"""Reproducible scale tests. Oracles here use the construction, not contestant code."""

from random import Random


def _extra(n):
    # Last two elements are the only answer. Exposes accidental quadratic scans.
    if n == 1:
        return [list(range(1, 10_001)), 19_999], [9998, 9999]
    if n == 3:
        return ["".join(map(chr, range(32, 127))) * 525], 95
    if n == 11:
        # Maximum of i * (10000 - i).
        return [list(range(1, 10_001))], 25_000_000
    if n == 20:
        return ["(" * 4999 + ")" * 5001], False
    if n == 32:
        return [")" + "(" * 14_999 + ")" * 14_999 + "("], 29_998
    if n == 33:
        return [list(range(3, 5000)) + [0, 1, 2], 0], 4997
    if n == 34:
        return [[-1] * 30_000 + [0] * 40_000 + [1] * 30_000, 0], [30_000, 69_999]
    if n == 41:
        values = list(range(1, 50_001))
        values[21_929] = -1
        Random(n).shuffle(values)
        return [values], 21_930
    if n == 42:
        return [[100_000] + [0] * 19_998 + [100_000]], 1_999_800_000
    if n == 53:
        return [[-2, 1] * 40_000 + [1, 2, 3, -4]], 7
    if n == 55:
        return [[1] * 9998 + [0, 1]], False
    if n == 56:
        return [[[i, i + 1] for i in reversed(range(10_000))]], [[0, 10_000]]
    if n == 76:
        return ["a" * 90_000 + "zzadobec", "abc"], "adobec"
    if n == 84:
        return [[10_000] * 100_000], 1_000_000_000
    if n == 121:
        return [[10_000, 9] * 40_000 + [1, 9999]], 9998
    if n == 125:
        return ["Ab,   bA" * 12_000], True
    if n == 128:
        values = list(range(-25_000, 25_000))
        Random(n).shuffle(values)
        return [values], len(values)
    if n == 136:
        return [list(range(14_999)) * 2 + [-1]], -1
    if n in (141, 142):
        return [list(range(10_000)), 4999], True if n == 141 else 4999
    if n == 153:
        return [list(range(3, 5000)) + [0, 1, 2]], 0
    if n == 167:
        return [[-1000] * 29_998 + [1, 2], 3], [29_999, 30_000]
    if n == 169:
        return [[-1, 1] * 24_999 + [-1]], -1
    if n == 209:
        return [99_991, [1] * 100_000], 99_991
    if n == 217:
        return [list(range(50_000))], False
    if n == 219:
        return [list(range(50_000)) + [0], 49_999], False
    if n == 239:
        return [list(range(10_000)) * 10, 99_991], [9999] * 10
    if n == 242:
        return ["az" * 25_000, "za" * 25_000], True
    if n == 268:
        return [list(range(10_000))], 10_000
    if n == 287:
        return [list(range(1, 50_001)) + [49_999]], 49_999
    if n == 347:
        return [[1, 2, 3] * 20_000 + [4] * 20_002 + [5] * 19_998, 1], [4]
    if n == 424:
        return ["A" * 49_999 + "BC" + "A" * 49_999, 1], 50_000
    if n == 438:
        return ["a" * 29_998 + "cb", "abc"], [29_997]
    if n == 525:
        return [[0, 1] * 50_000], 100_000
    if n == 560:
        return [[0] * 20_000, 0], 200_010_000
    if n == 704:
        return [list(range(-5000, 5000)), 4999], 9999
    if n == 739:
        return [[100] * 19_999 + [30]], [0] * 20_000
    if n == 1143:
        return ["a" * 1000, "b" * 1000], 0
    return None


def all_cases(problem):
    extra = _extra(problem["id"]) if "lists" in problem else None
    if extra is None:
        return problem["cases"]
    args, expected = extra
    return [*problem["cases"], {"args": args, "expected": expected}]
