"""Run submissions in an ephemeral, offline Docker container. No host fallback."""

import json
import os
import re
import selectors
import subprocess
import tempfile
import time
import uuid

from .cases import accepted, acm_format, acm_input, acm_output, dump, parse_acm
from .drivers import MARKER, PY, starter, wrap
from .stress import all_cases

__all__ = ["acm_format", "acm_input", "acm_output", "judge", "starter"]
IMAGE = "leetcoder-judge:1"
MESSAGES = {
    "CE": "编译失败",
    "RE": "运行异常",
    "TLE": "运行超时",
    "MLE": "内存超限",
    "OLE": "输出过多",
    "WA": "答案错误",
}


def _execute(task):
    name = "leetcoder-" + uuid.uuid4().hex
    cmd = [
        "docker",
        "run",
        "--pull=never",
        "--rm",
        "-i",
        "--name",
        name,
        "--network",
        "none",
        "--user",
        "65534:65534",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit=64",
        "--memory=768m",
        "--memory-swap=768m",
        "--cpus=1",
        "--ulimit",
        "nofile=256:256",
        "--tmpfs",
        "/tmp:exec,nosuid,nodev,size=96m,mode=1777",
        "--log-driver=none",
        IMAGE,
    ]
    # Cap the host-side transport as well as the student's stdout inside the container.
    with tempfile.TemporaryFile() as stdin, selectors.DefaultSelector() as io:
        stdin.write(dump(task).encode())
        stdin.seek(0)
        proc = subprocess.Popen(cmd, stdin=stdin, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        deadline = time.monotonic() + 50
        buf = {proc.stdout: bytearray(), proc.stderr: bytearray()}
        for stream in buf:
            io.register(stream, selectors.EVENT_READ)
        try:
            while io.get_map():
                if time.monotonic() >= deadline:
                    raise TimeoutError("判题容器超过时限")
                for key, _ in io.select(1):
                    data = os.read(key.fd, 65536)
                    if not data:
                        io.unregister(key.fileobj)
                        continue
                    buf[key.fileobj].extend(data)
                    if len(buf[key.fileobj]) > 8 << 20:
                        raise ValueError("判题输出过多")
            proc.wait(timeout=2)
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
                subprocess.run(["docker", "rm", "-f", name], timeout=6, check=False, capture_output=True)
            proc.stdout.close()
            proc.stderr.close()
        if proc.returncode == 137:
            return {"compile": {"status": "MLE"}}
        if proc.returncode:
            err = buf[proc.stderr].decode(errors="replace")
            raise RuntimeError(f"无法运行判题容器，请检查 Docker 并运行 ./judge/prepare.sh。{err[:500]}")
        return json.loads(buf[proc.stdout])


def _preview(text):
    if len(text) <= 6000:
        return text
    return text[:4500] + f"\n… 已省略 {len(text) - 5800} 个字符 …\n" + text[-1300:]


def _feedback(error, language, function):
    if function and language == "python":
        offset = PY.count("\n") + 1
        error = re.sub(
            r'(solution\.py", line )(\d+)', lambda m: m[1] + str(max(1, int(m[2]) - offset)), error
        )
    if function and language == "java":
        error = re.sub(r"(\.java:)(\d+)", lambda m: m[1] + str(max(1, int(m[2]) - 1)), error)
    return error[:4096]


def _verify(problem, case, output, function):
    if function:
        _, marker, raw = output.rpartition(MARKER)
        if not marker:
            return "RE", output, "函数没有返回可读取的结果"
        value = json.loads(raw)
        if "expected" not in case:
            return "RUN", dump(value), ""
        ok = accepted(problem, case, value)
        return ("AC" if ok else "WA"), dump(value), ""
    # Sample runs from the editor send raw ACM text. Preserve the underlying
    # comparator for valid alternate answers when that text is unchanged.
    if "args" not in case and "stdout" in case:
        for sample in problem["cases"][:2]:
            if case["stdin"].rstrip("\n") == acm_input(problem, sample).rstrip("\n") and case[
                "stdout"
            ] == acm_output(problem, sample):
                case = sample
                break
    if "args" in case and "expected" in case:
        try:
            ok = accepted(problem, case, parse_acm(problem, output))
        except (ValueError, KeyError, RecursionError):
            ok = False
    elif "stdout" in case:
        ok = output.split() == case["stdout"].split()
    else:
        return "RUN", output, ""
    return ("AC" if ok else "WA"), output, ""


def judge(problem: dict, language: str, mode: str, code: str, cases: list | None = None) -> dict:
    selected = all_cases(problem) if cases is None else cases
    report = {"status": "AC", "passed": 0, "total": len(selected), "runtime": 0, "details": [], "error": ""}
    if language not in {"python", "cpp", "java"} or mode not in {"function", "acm"} or not selected:
        return dict(report, status="ERROR", error="不支持的语言、模式或空测试集")
    function = mode == "function"
    try:
        inputs = [dump(t["args"]) if function else acm_input(problem, t) for t in selected]
        if not all(isinstance(s, str) for s in inputs):
            raise ValueError("输入必须是字符串")
        task = {
            "language": language,
            "function": function,
            "inputs": inputs,
            "javaClass": problem["method"]
            if function and problem.get("design")
            else "Solution"
            if function
            else "Main",
            "code": wrap(problem, code, language) if function else code,
        }
        response = _execute(task)
        if "compile" in response:
            prep = response["compile"]
            status = prep["status"]
            return dict(
                report,
                status=status,
                error=_feedback(prep.get("stderr") or MESSAGES[status], language, function),
            )
        for i, result in enumerate(response["results"]):
            case = selected[i]
            if function:
                expected = dump(case["expected"]) if "expected" in case else ""
            else:
                expected = acm_output(problem, case) if "expected" in case or "stdout" in case else ""
            status = result["status"]
            ms, actual = result["runtime"], result.get("stdout", "")
            report["runtime"] += ms
            error = _feedback(result.get("stderr", ""), language, function)
            log = ""
            if status == "OK":
                log = (actual.rpartition(MARKER)[0] if function else "") + error
                try:
                    status, actual, error = _verify(problem, case, actual, function)
                except (TypeError, ValueError, OverflowError, RecursionError):
                    status, error = "RE", "返回值无法解析，请检查输出格式"
            if status == "AC":
                report["passed"] += 1
            elif report["status"] in {"RUN", "AC"}:
                report.update(status=status, error=error or MESSAGES.get(status, ""))
            report["details"].append(
                {
                    "status": status,
                    "input": _preview(inputs[i]),
                    "expected": _preview(expected),
                    "actual": _preview(actual),
                    "log": log[:4000],
                    "runtime": ms,
                    "error": error[:4096],
                }
            )
        if report["status"] == "AC" and report["passed"] != len(selected):
            raise RuntimeError("未完成全部判题任务")
    except (
        OSError,
        subprocess.SubprocessError,
        RuntimeError,
        ValueError,
        TypeError,
        KeyError,
        IndexError,
        RecursionError,
    ) as exc:
        report.update(status="ERROR", error=str(exc)[:1024])
    return report
