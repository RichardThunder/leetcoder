from __future__ import annotations

import sys, json, collections, math, functools, heapq, operator, itertools, random, string, re
from typing import *
from collections import *
from math import *
from itertools import *
from functools import *
from heapq import *
from bisect import *
from string import *
from sortedcontainers import SortedDict, SortedList, SortedSet
from random import choice, randint, randrange, shuffle

sys.setrecursionlimit(100000)


class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def _decode(value, kind):
    if kind.endswith("[]"):
        return [_decode(v, kind[:-2]) for v in value]
    if kind == "ListNode":
        node = None
        for v in reversed(value or []):
            node = ListNode(v, node)
        return node
    if kind == "TreeNode":
        if not value or value[0] is None:
            return None
        items = iter(value)
        root = TreeNode(next(items))
        q = deque([root])
        while q:
            parent = q.popleft()
            for side in ("left", "right"):
                v = next(items, None)
                if v is not None:
                    child = TreeNode(v)
                    setattr(parent, side, child)
                    q.append(child)
        return root
    return value


def _encode(value, kind):
    if kind == "ListNode":
        result = []
        while value is not None:
            if len(result) > 200000:
                raise ValueError("输出链表过长或存在环")
            result.append(value.val)
            value = value.next
        return result
    if kind == "TreeNode":
        q = deque([value])
        result = []
        while q:
            if len(result) > 400000:
                raise ValueError("输出树过大或存在环")
            node = q.popleft()
            result.append(None if node is None else node.val)
            if node is not None:
                q.extend((node.left, node.right))
        while result and result[-1] is None:
            result.pop()
        return result
    if isinstance(value, (set, deque, map, range, filter, zip, reversed, type({}.values()), type({}.keys()))):
        return list(value)
    raise TypeError(f"无法序列化 {type(value)}")
