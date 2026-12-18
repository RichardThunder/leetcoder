#include "judge.hpp"
json read_input() {
    json args;
    cin >> args;
    return args;
}
void print_answer(json result) {
    cout << "\n@LEETCODER@" << result.dump() << endl;
}
