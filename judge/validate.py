"""Check all shipped reference implementations against all cases inside the sandbox.

Use "python -m judge.validate [--language cpp] [id ...]". Compiles related
drivers in batches to reduce CI time. Failures automatically fall back to the
regular individual judge. Never imports or runs a solution on the host.
"""

import argparse
import json
import re
import sys
from pathlib import Path

from . import _execute, judge
from .cases import accepted, dump
from .drivers import CPP, MARKER, wrap
from .stress import all_cases


def _batch(tasks, language):
    chunks, dispatch, cases = [], [], []
    for k, (p, code, _) in enumerate(tasks):
        driver = wrap(p, code, language)
        if language == "cpp":
            body = (
                driver.removeprefix(CPP)
                .replace("int main() {", "void run(json input) {")
                .replace("json input = read_input();", "")
            )
            chunks.append(f"namespace p{k} {{\n{body}\n}}")
            dispatch.append(f"case {k}: p{k}::run(t[1]); break;")
        elif language == "java":
            imports, _, body = driver.partition("\n")
            body = re.sub(r"(?m)^(?:public )?class ", "static class ", body)
            body = body.replace(
                "public static void main(String[] args) throws Exception {",
                "static void run(JsonArray input) throws Exception {",
            )
            body = body.replace(
                "JsonArray input = JsonParser.parseReader(new InputStreamReader(System.in)).getAsJsonArray();",
                "",
            )
            chunks.append(f"class P{k} {{\n{body}\n}}")
            dispatch.append(f"case {k}: P{k}.Judge.run(t.get(1).getAsJsonArray()); break;")
        else:
            chunks.append(driver)
        cases.extend((k, p, c) for c in all_cases(p))
    if language == "cpp":
        program = (
            "\n".join([CPP, *chunks])
            + "\nint main(){auto cases=read_input(); for(auto &t:cases) { switch(t[0].get<int>()) {"
            + "\n".join(dispatch)
            + "}}}"
        )
    elif language == "java":
        program = (
            "\n".join([imports, *chunks])
            + """
class Judge {
    public static void main(String[] args) throws Exception {
        for(JsonElement item: JsonParser.parseReader(new InputStreamReader(System.in)).getAsJsonArray()) {
            var t=item.getAsJsonArray();
            switch(t.get(0).getAsInt()){
"""
            + "\n".join(dispatch)
            + "}}}}"
        )
    else:
        program = f"""import sys,io,json
programs = [compile(c,"reference.py","exec") for c in {chunks!r}]
for i,args in json.load(sys.stdin):
    sys.stdin = io.StringIO(json.dumps(args))
    exec(programs[i], {{"__name__":"__main__"}})
"""
    result = _execute(
        {
            "language": language,
            "function": True,
            "code": program,
            "javaClass": "Solution",
            "inputs": [dump([[k, c["args"]] for k, _, c in cases])],
        }
    )
    if "compile" in result:
        raise ValueError(result["compile"]["stderr"][:1000])
    out = result["results"][0]
    if out["status"] != "OK":
        raise ValueError(out["status"] + out["stderr"][:800])
    answers = out["stdout"].split(MARKER)[1:]
    if len(answers) != len(cases):
        raise ValueError(f"only {len(answers)}/{len(cases)} outputs")
    for (_, p, c), ans in zip(cases, answers):
        actual = json.loads(ans.strip().splitlines()[0])
        if not accepted(p, c, actual):
            raise ValueError(f"{p['id']} expected {str(c['expected'])[:80]} got {str(actual)[:80]}")


def validate(tasks, lang, verbose=False):
    ids = " ".join(f"{p['id']}.{j}" for p, _, j in tasks)
    try:
        _batch(tasks, lang)
        print(f"{lang} OK {ids}", flush=True)
        return 0
    except (ValueError, IndexError) as exc:
        if verbose:
            print(f"{lang} retry {ids} {exc}", flush=True)
        n = len(tasks) // 2
        if n:
            return validate(tasks[:n], lang, verbose) + validate(tasks[n:], lang, verbose)
    p, code, _number = tasks[0]
    report = judge(p, lang, "function", code)
    if report["status"] == "AC":
        print(f"{lang} OK {ids}", flush=True)
        return 0
    failed = next((str(detail) for detail in report["details"] if detail["status"] != "AC"), "")
    print(f"{lang} FAIL {ids} {report['status']} {report['error'][:1000]} {failed[:500]}", flush=True)
    return 1


def main():
    args = argparse.ArgumentParser()
    args.add_argument("ids", nargs="*", type=int)
    args.add_argument("--language", choices=["cpp", "java", "python"])
    args.add_argument("--verbose", action="store_true")
    args.add_argument("--batch", type=int, default=12)
    opts = args.parse_args()
    problems = json.loads((Path(__file__).parents[1] / "content" / "problems.json").read_text())
    failures = 0
    for lang in [opts.language] if opts.language else ["python", "java", "cpp"]:
        key = "code" if lang == "python" else lang
        tasks = [
            (p, s[key], j)
            for p in problems
            if not opts.ids or p["id"] in opts.ids
            for j, s in enumerate(p["solutions"])
            if s.get(key)
        ]
        for i in range(0, len(tasks), opts.batch):
            failures += validate(tasks[i : i + opts.batch], lang, opts.verbose)
    return bool(failures)


if __name__ == "__main__":
    sys.exit(main())
