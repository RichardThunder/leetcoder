struct ListNode {
    int val;
    ListNode *next;
    ListNode(int val=0, ListNode *next=nullptr): val(val), next(next) {}
};
struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int val=0, TreeNode *left=nullptr, TreeNode *right=nullptr):
        val(val), left(left), right(right) {}
};
namespace harness {
template<typename T> struct reader {
    static T get(const json &v) {return v.get<T>();}
};
template<typename T> struct reader<vector<T>> {
    static vector<T> get(const json &v) {
        vector<T> out;
        for(auto &item:v) out.push_back(reader<T>::get(item));
        return out;
    }
};
template<> struct reader<char> {
    static char get(const json &v) {return v.get<string>().at(0);}
};
template<> struct reader<ListNode*> {
    static ListNode *get(const json &v) {
        ListNode head, *tail=&head;
        for(auto &n:v) tail=tail->next=new ListNode(n.get<int>());
        return head.next;
    }
};
template<> struct reader<TreeNode*> {
    static TreeNode *get(const json &v) {
        if(v.empty() || v.at(0).is_null()) return nullptr;
        auto root = new TreeNode(v[0].get<int>());
        queue<TreeNode*> q;
        q.push(root);
        size_t i=1;
        while(!q.empty() && i<v.size()) {
            auto node=q.front(); q.pop();
            for(auto ptr:{&node->left, &node->right}) {
                if(i<v.size() && !v[i].is_null()) {
                    q.push(*ptr = new TreeNode(v[i].get<int>()));
                }
                ++i;
            }
        }
        return root;
    }
};
inline json encode(TreeNode *root) {
    json out=json::array();
    queue<TreeNode*> q;
    q.push(root);
    while(!q.empty()) {
        if(out.size()>400000) throw runtime_error("输出树过大或存在环");
        auto node=q.front(); q.pop();
        if(!node) {out.push_back(nullptr); continue;}
        out.push_back(node->val);
        q.push(node->left); q.push(node->right);
    }
    while(!out.empty() && out.back().is_null()) out.erase(out.end()-1);
    return out;
}
inline json encode(ListNode *node) {
    json out=json::array();
    while(node) {
        if(out.size()>200000) throw runtime_error("输出链表过长或存在环");
        out.push_back(node->val);
        node=node->next;
    }
    return out;
}
inline json encode(char c) {return string(1,c);}
template<typename T> json encode(const T &v) {return v;}
template<typename T> json encode(const vector<T> &v) {
    json out=json::array();
    for(auto &x:v) out.push_back(encode(x));
    return out;
}
}
