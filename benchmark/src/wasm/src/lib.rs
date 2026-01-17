use indextree::{Arena, NodeId};
use wasm_bindgen::prelude::*;

/// WASM 批量性能测试接口
/// 所有测试逻辑在 Rust 内部完成，避免 FFI 开销干扰测试结果
#[wasm_bindgen]
pub struct WasmBenchmark;

#[wasm_bindgen]
impl WasmBenchmark {
    /// 批量创建节点测试
    /// 在 Rust 内部创建 node_count 个节点，返回耗时（纳秒）
    #[wasm_bindgen]
    pub fn bench_node_creation(node_count: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        for i in 0..node_count {
            arena.new_node(i as u32);
        }
        arena.count()
    }

    /// 批量构建树测试
    /// 构建深度为 depth，每节点 children_per_node 个子节点的树
    #[wasm_bindgen]
    pub fn bench_build_tree(depth: usize, children_per_node: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        Self::build_tree_recursive(&mut arena, root, depth, children_per_node, 1);
        arena.count()
    }

    fn build_tree_recursive(
        arena: &mut Arena<u32>,
        parent: NodeId,
        depth: usize,
        children_per_node: usize,
        value: u32,
    ) -> u32 {
        if depth == 0 {
            return value;
        }
        let mut next_value = value;
        for _ in 0..children_per_node {
            let child = arena.new_node(next_value);
            parent.append(child, arena);
            next_value = Self::build_tree_recursive(arena, child, depth - 1, children_per_node, next_value + 1);
        }
        next_value
    }

    /// 祖先查询测试
    /// 构建树后，查询最深叶子节点的祖先
    #[wasm_bindgen]
    pub fn bench_ancestors_query(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        
        // 构建树并获取最深的叶子节点
        let leaf = Self::build_tree_and_get_leaf(&mut arena, root, depth, children_per_node);
        
        // 多次查询祖先
        let mut total = 0;
        for _ in 0..iterations {
            total += leaf.ancestors(&arena).count();
        }
        total
    }

    fn build_tree_and_get_leaf(
        arena: &mut Arena<u32>,
        parent: NodeId,
        depth: usize,
        children_per_node: usize,
    ) -> NodeId {
        if depth == 0 {
            return parent;
        }
        let mut last_leaf = parent;
        for i in 0..children_per_node {
            let child = arena.new_node((depth * 10 + i) as u32);
            parent.append(child, arena);
            last_leaf = Self::build_tree_and_get_leaf(arena, child, depth - 1, children_per_node);
        }
        last_leaf
    }

    /// 后代遍历测试
    /// 构建树后，多次遍历所有后代
    #[wasm_bindgen]
    pub fn bench_descendants_traversal(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        Self::build_tree_recursive(&mut arena, root, depth, children_per_node, 1);
        
        // 多次遍历后代
        let mut total = 0;
        for _ in 0..iterations {
            total += root.descendants(&arena).count();
        }
        total
    }

    /// 深度优先遍历测试（使用 traverse 迭代器）
    #[wasm_bindgen]
    pub fn bench_dfs_traversal(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        Self::build_tree_recursive(&mut arena, root, depth, children_per_node, 1);
        
        // 多次深度优先遍历
        let mut total = 0;
        for _ in 0..iterations {
            total += root.traverse(&arena).count();
        }
        total
    }
}
