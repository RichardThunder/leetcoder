"""ACM wire formats and local problem-specific acceptance checks."""

import json
from collections import Counter
from math import isclose


def dump(x):
    return json.dumps(x, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def _style(p, t):
    if t in ("int[]", "double[]", "long[]", "char[]", "TreeNode", "ListNode", "bool[]"):
        return "array"
    if t == "str[]":
        return "words"
    if t in ("int[][]", "double[][]", "char[][]") and p["id"] not in {120, 632, 815, 133, 138}:
        return "matrix"
    if t.endswith("[]"):
        return "json"
    return "scalar"


def _flat(values):
    return " ".join(str(v) if type(v) in (str, int, float) else dump(v) for v in values)


def acm_input(problem, case):
    if "stdin" in case:
        return case["stdin"]
    args = case["args"]
    if problem.get("design"):
        return dump(args[0]) + "\n" + dump(args[1]) + "\n"
    if problem["id"] == 1:
        return f"{len(args[0])} {args[1]}\n{_flat(args[0])}\n"
    lines = []
    for arg, value in zip(problem["params"], args):
        style = _style(problem, arg["type"])
        if style == "array":
            lines += [str(len(value or [])), _flat(value or [])]
        elif style == "words":
            lines.extend([str(len(value)), *value])
        elif style == "matrix":
            lines.append(f"{len(value)} {len(value[0]) if value else 0}")
            lines.extend(map(_flat, value))
        else:
            lines.append(value if isinstance(value, str) else dump(value))
    return "\n".join(lines) + "\n"


def _out_type(problem):
    if problem.get("design") or problem["id"] in (26, 27, 80):
        return "json"
    ty = problem["returns"]
    if ty == "void":
        ty = problem["params"][0]["type"]
    if problem["id"] in (37, 48, 73, 130, 289, 542, 733):
        return "matrix"
    if problem["id"] in (142, 160):
        return "int"
    if ty in ("char[]", "int[]", "bool[]", "long[]", "double[]", "TreeNode", "ListNode"):
        return "array"
    if ty.endswith("[]"):
        return "json"
    return ty


def acm_output(problem, case):
    if "stdout" in case:
        return case["stdout"]
    value = case["expected"]
    if _out_type(problem) == "matrix":
        return "\n".join(_flat(row) for row in value)
    if _out_type(problem) == "array":
        return _flat(value or [])
    if isinstance(value, str):
        return value
    return dump(value)


def acm_format(problem):
    if problem.get("design"):
        return "输入两行 JSON 数组，依次为方法名列表和对应参数列表。输出一行 JSON 结果数组，构造器和无返回值的方法输出 null。"
    rules = []
    for arg in problem["params"]:
        kind = arg["type"]
        style = _style(problem, kind)
        rule = {
            "array": "第一行长度，第二行空格分隔的元素",
            "words": "第一行字符串个数，随后每行一个字符串，保留空行和空格",
            "matrix": "第一行行数和列数，随后逐行输入，元素以空格分隔",
            "json": "一行 JSON 数组",
            "scalar": "一行",
        }[style]
        if kind == "TreeNode":
            rule += "（层序，空位为 null）"
        rules.append(f"{arg['name']}（{kind}）{rule}")
    if problem["id"] == 1:
        rules = ["第一行输入数组长度 n 和目标值 target，第二行输入 n 个整数，均用空格分隔"]
    out = {
        "array": "一行空格分隔的元素，不含长度，空数组输出空行，树按层序输出",
        "matrix": "矩阵本身，不含行列数，每行的元素以空格分隔",
        "json": "一行 JSON 数组",
        "bool": "true 或 false",
        "str": "一行字符串，无引号",
    }.get(_out_type(problem), "一行结果")
    if problem["id"] in (26, 27, 80):
        out = "一行 JSON 数组 [k, 修改后数组的前 k 个元素]"
    if problem["id"] in (142, 160):
        out = "节点值，无对应节点输出 null"
    return "每次运行一组数据。按顺序读入以下参数。\n" + "\n".join(rules) + "\n输出" + out + "。"


def parse_acm(problem, actual):
    kind = _out_type(problem)
    if kind == "str":
        return actual.rstrip("\r\n")
    if kind == "matrix":
        if actual.lstrip().startswith("["):
            return json.loads(actual)
        rows = [row.split() for row in actual.strip().splitlines()]
        if problem["id"] in (37, 130):
            return rows
        return [[int(n) for n in row] for row in rows]
    if kind == "array":
        return [json.loads(s) for s in actual.split()]
    if kind == "bool":
        return {"1": True, "0": False, "true": True, "false": False}[actual.strip().lower()]
    return json.loads(actual)


def _equal(x, y):
    if type(x) is bool or type(y) is bool:
        return x is y
    if isinstance(x, list) and isinstance(y, list):
        return len(x) == len(y) and all(_equal(i, j) for i, j in zip(x, y))
    if isinstance(x, float):
        return isclose(x, y, rel_tol=1e-5, abs_tol=1e-6)
    return x == y


def _bst(nodes, nums):
    if not nodes:
        return not nums
    if not isinstance(nodes, list) or len(nodes) > len(nums) * 2 + 1:
        return False
    children = {}
    queue = [0]
    i = 1
    for index in queue:
        pair = [n if n < len(nodes) and nodes[n] is not None else None for n in (i, i + 1)]
        children[index] = pair
        queue.extend(child for child in pair if child is not None)
        i += 2
    if i < len(nodes) or len(queue) != len(nums):
        return False
    heights = {None: 0}
    sizes = {None: 0}
    # A balanced subtree must use a contiguous slice of the sorted input.
    for index in reversed(queue):
        left, right = children[index]
        if abs(heights[left] - heights[right]) > 1:
            return False
        heights[index] = max(heights[left], heights[right]) + 1
        sizes[index] = sizes[left] + sizes[right] + 1
    pending = [(0, 0)]
    for index, lo in pending:
        left, right = children[index]
        rank = lo + sizes[left]
        if nodes[index] != nums[rank]:
            return False
        if left is not None:
            pending.append((left, lo))
        if right is not None:
            pending.append((right, rank + 1))
    return True


def accepted(problem, case, value):
    """Allow equally good solutions, preserving direction, duplicates and required order."""
    try:
        n, target, args = problem["id"], case["expected"], case["args"]
        if _equal(target, value):
            return True
        if n == 5:
            return (
                isinstance(value, str)
                and len(value) == len(target)
                and value == value[::-1]
                and value in args[0]
            )
        if n == 108:
            return _bst(value, args[0])
        if n == 162:
            a = args[0]
            return (
                type(value) is int
                and 0 <= value < len(a)
                and (value == 0 or a[value] > a[value - 1])
                and (value == len(a) - 1 or a[value] > a[value + 1])
            )
        if n == 210 and target:
            idx = {k: i for i, k in enumerate(value)}
            return (
                len(value) == args[0]
                and set(idx) == set(range(args[0]))
                and all(idx[y] < idx[x] for x, y in args[1])
            )
        if n == 269 and target:
            if not isinstance(value, str) or sorted(value) != sorted(target):
                return False
            rank = {c: i for i, c in enumerate(value)}
            keys = [list(map(rank.get, w)) for w in args[0]]
            return keys == sorted(keys)
        if n == 27:
            return len(value) == 2 and value[0] == target[0] and sorted(value[1]) == sorted(target[1])
        if n == 380:
            choices = set()
            if len(value) != len(target):
                return False
            for op, params, x, y in zip(*args, value, target):
                if op == "getRandom":
                    if type(x) is not int or x not in choices:
                        return False
                elif not _equal(x, y):
                    return False
                elif op == "insert":
                    choices.add(params[0])
                elif op == "remove":
                    choices.discard(params[0])
            return True
        if n == 373:
            a, b = map(Counter, args[:2])
            freq = Counter(map(tuple, value))
            return sorted(map(sum, target)) == sorted(map(sum, value)) and all(
                count <= a[x] * b[y] for (x, y), count in freq.items()
            )
        if (
            n in {15, 39, 49, 77, 78}
            and isinstance(value, list)
            and all(isinstance(v, list) for v in value)
        ):
            return sorted(map(sorted, value)) == sorted(map(sorted, target))
        if n in {1, 17, 22, 30, 46, 51, 113, 131, 212, 310, 336, 347, 417, 438, 721, 863, 973}:
            return isinstance(value, list) and _equal(sorted(value), sorted(target))
    except (ValueError, TypeError, KeyError, IndexError, OverflowError, RecursionError):
        pass
    return False
