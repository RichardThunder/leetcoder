"""Function-mode adapters. Each test runs in a fresh process inside the judge image."""

from pathlib import Path

TEMPLATES = Path(__file__).with_name("templates")
PY = (TEMPLATES / "prelude.py").read_text()
CPP = (TEMPLATES / "prelude.hpp").read_text()
JAVA = (TEMPLATES / "prelude.java").read_text()
MARKER = "\n@LEETCODER@"
PREFIX_LENGTH = {26, 27, 80}
LINKS = {141: 1, 142: 1, 160: 2}
ACM = {
    "python": "import sys\n\ndef solve():\n    # 读取标准输入，将答案写到标准输出\n    pass\n\nif __name__ == '__main__':\n    solve()\n",
    "cpp": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    \n    return 0;\n}\n",
    "java": "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        var in = new BufferedReader(new InputStreamReader(System.in));\n        \n    }\n}\n",
}


def typename(t, lang):
    if t.endswith("[]"):
        inner = typename(t[:-2], lang)
        return {"cpp": f"vector<{inner}>", "python": f"list[{inner}]", "java": inner + "[]"}[lang]
    return {
        "python": {
            "char": "str",
            "long": "int",
            "double": "float",
            "void": "None",
            "ListNode": "Optional[ListNode]",
            "TreeNode": "Optional[TreeNode]",
        },
        "java": {"str": "String", "bool": "boolean"},
        "cpp": {"str": "string", "ListNode": "ListNode*", "TreeNode": "TreeNode*", "long": "long long"},
    }[lang].get(t, t)


def starter(problem, language, mode):
    if mode == "acm":
        return ACM[language]
    design = problem.get("design", [])
    cls = problem["method"] if design else "Solution"
    lines = []
    comment = "# " if language == "python" else "// "
    kinds = [problem["returns"], *[p["type"] for p in problem["params"]]]
    if any("TreeNode" in kind for kind in kinds):
        lines.append(comment + "内置 TreeNode，字段为 val、left、right，输入为层序数组，null 表示空位。")
    if any("ListNode" in kind for kind in kinds):
        lines.append(comment + "内置 ListNode，字段为 val、next，测试数组会自动转为链表。")
    if problem["id"] in LINKS:
        lines.append(comment + "判题器会预先连接链表，函数参数只包含头节点。")
    lines.append(f"class {cls}" + (":" if language == "python" else " {"))
    if language == "cpp":
        lines.append("public:")
    for method in [problem, *design]:
        ctor = design and method is problem
        args = []
        params = method["params"][: LINKS.get(problem["id"])]
        for arg in params:
            name, kind = arg["name"], arg["type"]
            ty = typename(kind, language)
            if language == "python":
                args.append(f"{name}: {ty}")
            elif language == "cpp":
                args.append(f"{ty}{'&' if kind.endswith('[]') else ''} {name}")
            else:
                args.append(f"{arg.get('javaType', ty)} {name}")
        name = method["method"]
        returns = typename(method["returns"], language)
        if language == "python":
            name = "__init__" if ctor else name
            lines.append(f"    def {name}({', '.join(['self', *args])}) -> {returns}:\n        pass\n")
        else:
            prefix = ""
            if language == "java":
                prefix = "public "
                returns = method.get("javaReturns", returns)
            if not ctor:
                prefix += returns + " "
            lines.append(f"    {prefix}{name}({', '.join(args)}) {{\n        \n    }}")
    if language != "python":
        lines.append("};" if language == "cpp" else "}")
    return "\n".join(lines) + "\n"


def _python(problem, code):
    number, method = problem["id"], problem["method"]
    types = [p["type"] for p in problem["params"]]
    lines = [PY, code, "_raw = json.load(sys.stdin)"]
    if problem.get("design"):
        lines.extend(
            [
                f"_obj = {method}(*[_decode(v, t) for v,t in zip(_raw[1][0], {types!r})])",
                "_ans = [None]",
                f"_allowed = {[m['method'] for m in problem['design']]!r}",
                "for _name, _values in zip(_raw[0][1:], _raw[1][1:]):",
                "    if _name not in _allowed: raise ValueError('未知方法')",
                "    _ans.append(getattr(_obj, _name)(*_values))",
            ]
        )
    else:
        lines.append(f"_a = [_decode(v,t) for v,t in zip(_raw,{types!r})]")
        if number in LINKS:
            lines.extend(
                [
                    "_nodes = []",
                    f"for _head in _a[:{LINKS[number]}]:",
                    "    _chain = []",
                    "    while _head:",
                    "        _chain.append(_head)",
                    "        _head = _head.next",
                    "    _nodes.append(_chain)",
                    "_shared = _nodes[0][_a[-2]] if 0 <= _a[-2] < len(_nodes[0]) else None"
                    if number == 160
                    else "_shared = _nodes[0][_a[1]] if 0 <= _a[1] < len(_nodes[0]) else None",
                    "if _shared is not None:",
                    "    if _a[-1] == 0: _a[1] = _shared\n    else: _nodes[1][_a[-1] - 1].next = _shared"
                    if number == 160
                    else "    _nodes[0][-1].next = _shared",
                    f"_a = _a[:{LINKS[number]}]",
                ]
            )
        lines.append(f"_ans = Solution().{method}(*_a)")
        kind = problem["returns"]
        if number in {142, 160}:
            lines.append("_ans = None if _ans is None else _ans.val if _ans is _shared else '节点不匹配'")
        elif number in PREFIX_LENGTH:
            lines.append("_ans = [_ans, _a[0][:_ans]]")
        else:
            if kind == "void":
                lines.append("_ans = _a[0]")
                kind = types[0]
            if kind in {"ListNode", "TreeNode"}:
                lines.append(f"_ans = _encode(_ans, {kind!r})")
    lines.append(f"print({MARKER!r} + json.dumps(_ans, default=lambda x:_encode(x,''),ensure_ascii=False))")
    return "\n".join(lines)


def _read(arg, array, index, cpp):
    ty = arg["type"]
    if cpp:
        return f"harness::reader<{typename(ty, 'cpp')}>::get({array}.at({index}))"
    json_arg = f"{array}.get({index})"
    converter = {"TreeNode": "toTree", "ListNode": "toList", "ListNode[]": "toLists"}.get(ty)
    if converter:
        return f"{converter}({json_arg})"
    java_type = arg.get("javaType", typename(ty, "java"))
    if "<" in java_type:
        return f"({java_type})gson.fromJson({json_arg}, new TypeToken<{java_type}>(){{}}.getType())"
    return f"gson.fromJson({json_arg}, {java_type}.class)"


def _links(number, cpp):
    null = "nullptr" if cpp else "null"
    node = "ListNode*" if cpp else "ListNode"
    get = "->" if cpp else "."
    pos = "a2" if number == 160 else "a1"
    lines = [
        f"{node} shared = {pos} < 0 ? {null} : a0;",
        f"for (int i=0; i<{pos} && shared!={null}; ++i) shared = shared{get}next;",
        f"if (shared != {null}) {{",
    ]
    if number == 160:
        lines.extend(
            [
                "if (a3 == 0) a1 = shared;",
                "else {",
                f"{node} tail = a1;",
                f"for (int i=1; i<a3; ++i) tail=tail{get}next;",
                f"tail{get}next = shared;",
                "}",
            ]
        )
    else:
        lines.extend(
            [
                f"{node} tail = a0;",
                f"while(tail{get}next!={null}) tail=tail{get}next;",
                f"tail{get}next = shared;",
            ]
        )
    return lines + ["}"]


def _compiled(problem, code, cpp):
    number, method = problem["id"], problem["method"]
    if cpp:
        lines = [
            CPP,
            '#line 1 "user.cpp"',
            code,
            '#line 1 "driver.cpp"',
            "int main() {",
            "json input = read_input();",
            "json result;",
        ]
    else:
        lines = [
            (
                "import java.util.*; import java.io.*; import java.util.stream.*; import java.math.*; "
                "import java.util.function.*; import com.google.gson.*; import com.google.gson.reflect.TypeToken;"
            ),
            code,
            JAVA,
        ]
    params = problem["params"]
    if problem.get("design"):
        if cpp:
            lines += [
                "auto &ops=input.at(0);",
                "auto &rows=input.at(1);",
                "auto &init=rows.at(0);",
                "result=json::array({nullptr});",
            ]
        else:
            lines += [
                "JsonArray ops=input.get(0).getAsJsonArray(), rows=input.get(1).getAsJsonArray();",
                "JsonArray init=rows.get(0).getAsJsonArray();",
                "List<Object> output=new ArrayList<>(); output.add(null); result=output;",
            ]
        args = ", ".join(_read(a, "init", i, cpp) for i, a in enumerate(params))
        lines.append(f"{method} obj{{{args}}};" if cpp else f"{method} obj = new {method}({args});")
        lines.append("for (int i=1; i<ops.size(); ++i) {")
        lines.append("auto &args=rows.at(i);" if cpp else "JsonArray row=rows.get(i).getAsJsonArray();")
        for m in problem["design"]:
            name = m["method"]
            lines.append(
                f'if(ops.at(i)=="{name}") {{'
                if cpp
                else f'if(ops.get(i).getAsString().equals("{name}")) {{'
            )
            vals = ", ".join(_read(a, "args" if cpp else "row", i, cpp) for i, a in enumerate(m["params"]))
            call = f"obj.{name}({vals})"
            if m["returns"] == "void":
                lines.append(call + ";")
                call = "nullptr" if cpp else "null"
            lines.append(f"result.push_back({call});" if cpp else f"output.add({call});")
            lines.append("continue; }")
        lines.append(
            'throw runtime_error("未知方法"); }'
            if cpp
            else 'throw new IllegalArgumentException("未知方法"); }'
        )
    else:
        for i, param in enumerate(params):
            lines.append(f"{'auto' if cpp else 'var'} a{i} = {_read(param, 'input', i, cpp)};")
        if number in LINKS:
            lines += _links(number, cpp)
        args = ", ".join(f"a{i}" for i in range(LINKS.get(number, len(params))))
        call = ("" if cpp else "new ") + f"Solution().{method}({args})"
        if problem["returns"] == "void":
            lines.append(call + ";")
            call = "a0"
        if number in PREFIX_LENGTH:
            lines.append(f"int k={call};")
            lines.append(
                "result=json::array({k,vector<int>(a0.begin(),a0.begin()+clamp(k,0,(int)a0.size()))});"
                if cpp
                else "result=Arrays.asList(k,Arrays.copyOf(a0,Math.min(Math.max(0,k),a0.length)));"
            )
        elif number in {142, 160}:
            lines.append(("auto" if cpp else "var") + f" p={call};")
            lines.append(
                'if(p==nullptr) result=nullptr; else if(p==shared) result=p->val; else result="节点不匹配";'
                if cpp
                else 'if(p==null) result=null; else if(p==shared) result=p.val; else result="节点不匹配";'
            )
        else:
            lines.append(f"result = {'harness::' if cpp else ''}encode({call});")
    lines.append(
        "print_answer(result); }"
        if cpp
        else 'System.out.println("\\n@LEETCODER@" + gson.toJson(result)); }}'
    )
    return "\n".join(lines)


def wrap(problem, code, language):
    if language == "python":
        return _python(problem, code)
    return _compiled(problem, code, language == "cpp")
