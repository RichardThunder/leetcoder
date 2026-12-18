import json
import os
import unittest
from pathlib import Path
from unittest.mock import patch

from . import acm_input, acm_output, judge, starter
from .cases import _style, accepted, parse_acm
from .stress import all_cases


def problems():
    return {
        p["id"]: p for p in json.loads((Path(__file__).parents[1] / "content/problems.json").read_text())
    }


class ComparisonTests(unittest.TestCase):
    def test_alternative_answers(self):
        examples = [
            (1, [[2, 7], 9], [0, 1], [1, 0], [0, 0]),
            (5, ["babad"], "bab", "aba", "bad"),
            (15, [], [[-1, 0, 1]], [[1, -1, 0]], [[1, 0, 0]]),
            (46, [], [[1, 2], [2, 1]], [[2, 1], [1, 2]], [[1, 2], [1, 2]]),
            (
                108,
                [[1, 2, 3, 4]],
                [2, 1, 3, None, None, None, 4],
                [3, 2, 4, 1],
                [1, None, 2, None, 3, None, 4],
            ),
            (162, [[1, 2, 1, 3, 2]], 1, 3, 4),
            (210, [3, [[2, 1], [2, 0]]], [0, 1, 2], [1, 0, 2], [1, 2, 0]),
            (269, [["ab", "bc"]], "abc", "cab", "cba"),
            (
                380,
                [["RandomizedSet", "insert", "insert", "getRandom"], [[], [1], [2], []]],
                [None, True, True, 1],
                [None, True, True, 2],
                [None, True, True, 0],
            ),
            (399, [], [3.142], [3.14200001], [3.15]),
            (373, [[1, 2], [1, 2], 2], [[1, 1], [1, 2]], [[1, 1], [2, 1]], [[1, 1], [1, 1]]),
        ]
        for n, args, expected, good, bad in examples:
            with self.subTest(number=n):
                case = {"args": args, "expected": expected}
                self.assertTrue(accepted({"id": n}, case, good))
                self.assertFalse(accepted({"id": n}, case, bad))

    def read_input(self, p, wire):
        lines = iter(wire.split("\n")[:-1])
        if p.get("design"):
            return [json.loads(line) for line in lines]
        if p["id"] == 1:
            n, target = map(int, next(lines).split())
            nums = list(map(int, next(lines).split()))
            self.assertEqual(n, len(nums))
            return [nums, target]

        def row(width):
            tokens = next(lines).split()
            self.assertEqual(width, len(tokens))
            if kind.startswith("char"):
                return tokens
            if kind.startswith("int") or kind == "ListNode":
                return list(map(int, tokens))
            return [json.loads(t) for t in tokens]

        args = []
        for arg in p["params"]:
            kind = arg["type"]
            style = _style(p, kind)
            if style == "array":
                args.append(row(int(next(lines))))
            elif style == "words":
                args.append([next(lines) for _ in range(int(next(lines)))])
            elif style == "matrix":
                m, n = map(int, next(lines).split())
                args.append([row(n) for _ in range(m)])
            elif kind in ("str", "char"):
                args.append(next(lines))
            else:
                args.append(json.loads(next(lines)))
        self.assertEqual([], list(lines))
        return args

    def test_wire_format_all_cases(self):
        for p in problems().values():
            for lang in ("python", "cpp", "java"):
                for mode in ("acm", "function"):
                    self.assertTrue(starter(p, lang, mode).strip())
            for i, case in enumerate(all_cases(p)):
                with self.subTest(n=p["id"], case=i):
                    wire = acm_input(p, case)
                    self.assertTrue(wire.endswith("\n"))
                    self.assertEqual(case["args"], self.read_input(p, wire))
                    self.assertTrue(accepted(p, case, parse_acm(p, acm_output(p, case))))

    def test_docker_unavailable(self):
        with patch("judge._execute", side_effect=RuntimeError("Docker unavailable")):
            r = judge(problems()[1], "python", "function", "pass")
            self.assertEqual(r["status"], "ERROR")


@unittest.skipUnless(
    os.getenv("LEETCODER_TEST_DOCKER"), "set LEETCODER_TEST_DOCKER=1 to run real submissions"
)
class DockerTests(unittest.TestCase):
    def setUp(self):
        self.problem = problems()[1]

    def check(self, code, status="AC", language="python", mode="acm", cases=None):
        r = judge(self.problem, language, mode, code, cases)
        self.assertEqual(r["status"], status, str(r)[:1000])
        return r

    def test_isolation_and_limits(self):
        run = [{"stdin": "", "stdout": "ok"}]
        self.check(
            """import os
assert os.getuid()!=0
assert not os.path.exists('/var/run/docker.sock')
assert os.listdir('/sys/class/net')==['lo']
assert os.statvfs('/').f_flag & os.ST_RDONLY
print('ok')""",
            cases=run,
        )
        self.check("if :", "CE", cases=run)
        self.check("print(1/0)", "RE", cases=run)
        self.check("while True: pass", "TLE", cases=run)
        self.check("x=bytearray(400*1024*1024)", "MLE", cases=run)
        self.check("print('X'*300000)", "OLE", cases=run)
        self.check("print('no')", "WA", cases=run)
        r = self.check("print('ok')", "RUN", cases=[{"stdin": ""}])
        self.assertEqual(r["details"][0]["actual"], "ok\n")

    def test_custom_functions(self):
        code = "class Solution:\n    def twoSum(self,nums,target):\n        print('debug')\n        return [1,0]"
        r = self.check(code, "RUN", mode="function", cases=[{"args": [[4, 5], 9]}])
        self.assertEqual(r["details"][0]["log"].strip(), "debug")
        self.assertEqual(r["details"][0]["actual"], "[1,0]")
        self.check(
            "class Solution:\n    def twoSum(self,nums,target):\n        return [0,0]",
            "WA",
            mode="function",
            cases=[{"args": [[4, 5], 9], "expected": [0, 1]}],
        )

    def test_reference(self):
        for lang, key in (("python", "code"), ("cpp", "cpp"), ("java", "java")):
            with self.subTest(lang=lang):
                r = self.check(self.problem["solutions"][0][key], language=lang, mode="function")
                self.assertEqual(r["passed"], len(all_cases(self.problem)))

    def test_acm(self):
        run = [{"stdin": "4 9\n2 7 11 15\n", "stdout": "0 1"}]
        self.check(
            "n,t=map(int,input().split()); a=list(map(int,input().split())); print(0,a.index(t-a[0]))",
            cases=run,
        )
        self.check(
            '#include <iostream>\nint main(){int n,t;std::cin>>n>>t;std::cout<<0<<" "<<n-3;}',
            language="cpp",
            cases=run,
        )
        self.check(
            'public class Main{public static void main(String[] args){System.out.println("0 1");}}',
            language="java",
            cases=run,
        )
        code = """n,t=map(int,input().split())
a=list(map(int,input().split()))
seen={}
for i,x in enumerate(a):
    if t-x in seen:
        print(i,seen[t-x])
        break
    seen[x]=i
"""
        self.check(code)


if __name__ == "__main__":
    unittest.main()
