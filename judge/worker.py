"""Runs *inside* the read-only judge image. Only stdin and scratch files are used."""

import json
import os
import resource
import signal
import subprocess
import sys
import tempfile
from pathlib import Path
from time import monotonic


def run(cmd, stdin, timeout, compiling=False):
    def limits():
        size = 32 << 20 if compiling else 256 << 10
        resource.setrlimit(resource.RLIMIT_FSIZE, (size, size))
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
        if not compiling and cmd[0] != "java":
            resource.setrlimit(resource.RLIMIT_AS, (320 << 20, 320 << 20))

    with tempfile.TemporaryFile() as stdout, tempfile.TemporaryFile() as stderr:
        started = monotonic()
        child = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=stdout,
            stderr=stderr,
            start_new_session=True,
            preexec_fn=limits,  # noqa: PLW1509 - single-threaded worker
        )
        status = "OK"
        try:
            child.communicate(stdin.encode(), timeout=timeout)
        except subprocess.TimeoutExpired:
            status = "TLE"
        finally:
            try:
                os.killpg(child.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            child.wait()
        ms = round((monotonic() - started) * 1000)
        stdout.seek(0)
        stderr.seek(0)
        out = stdout.read(256 << 10).decode(errors="replace")
        err = stderr.read(8192).decode(errors="replace")
        if len(out) >= 256 << 10 or child.returncode == -signal.SIGXFSZ:
            status = "OLE"
        elif status == "OK" and child.returncode:
            if compiling:
                status = "CE"
            elif child.returncode == -signal.SIGKILL or any(
                word in err for word in ("MemoryError", "OutOfMemoryError", "bad_alloc")
            ):
                status = "MLE"
            else:
                status = "RE"
        if status == "RE" and not err:
            err = f"进程异常结束，退出码 {child.returncode}"
        return {"status": status, "runtime": ms, "stdout": out, "stderr": err}


def main():
    task = json.load(sys.stdin)
    lang = task["language"]
    if lang == "cpp":
        source = "solution.cpp"
        compile_cmd = ["g++", "-std=c++20", "-O1", "-fmax-errors=4", source, "-o", "solution"]
        if task["function"]:
            compile_cmd.extend(["-include", "/opt/judge/judge.hpp", "/opt/judge/judge.o"])
        execute = ["./solution"]
    elif lang == "java":
        source = task["javaClass"] + ".java"
        cp = ".:/usr/share/java/gson.jar"
        compile_cmd = [
            "javac",
            "-J-Xmx256m",
            "-J-XX:TieredStopAtLevel=1",
            "-proc:none",
            "-cp",
            cp,
            "-encoding",
            "UTF-8",
            source,
        ]
        execute = [
            "java",
            "-XX:ActiveProcessorCount=1",
            "-XX:+UseSerialGC",
            "-XX:TieredStopAtLevel=1",
            "-Xmx256m",
            "-Dfile.encoding=UTF-8",
            "-cp",
            cp,
            "Judge" if task["function"] else task["javaClass"],
        ]
    else:
        source = "solution.py"
        compile_cmd = ["python3", "-I", "-m", "py_compile", source]
        execute = ["python3", "-I", source]
    Path(source).write_text(task["code"])
    prep = run(compile_cmd, "", 20, compiling=True)
    if prep["status"] != "OK":
        return {"compile": prep}
    deadline = monotonic() + 22
    results = []
    length = 0
    for stdin in task["inputs"]:
        remaining = deadline - monotonic()
        if remaining <= 0:
            results.append({"status": "TLE", "runtime": 0, "stderr": "整组测试用时超过 22 秒"})
            break
        result = run(execute, stdin, min(remaining, 3))
        length += len(result["stdout"]) + len(result["stderr"])
        if length > 2 << 20:
            result.update(status="OLE", stdout="")
        results.append(result)
        if result["status"] != "OK":
            break
    return {"results": results}


if __name__ == "__main__":
    print(json.dumps(main(), ensure_ascii=False))
