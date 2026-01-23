use indextree::{Arena, NodeId};
use rkyv::rancor;
use wasm_bindgen::prelude::*;
use core::num::NonZeroUsize;

/// WASM 批量性能测试接口
#[wasm_bindgen]
pub struct WasmBenchmark;

#[wasm_bindgen]
impl WasmBenchmark {
    /// 批量创建节点测试
    #[wasm_bindgen]
    pub fn bench_node_creation(node_count: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        for i in 0..node_count {
            arena.new_node(i as u32);
        }
        arena.count()
    }

    /// 批量构建树测试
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
    #[wasm_bindgen]
    pub fn bench_ancestors_query(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        let leaf = Self::build_tree_and_get_leaf(&mut arena, root, depth, children_per_node);
        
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
    #[wasm_bindgen]
    pub fn bench_descendants_traversal(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        Self::build_tree_recursive(&mut arena, root, depth, children_per_node, 1);
        
        let mut total = 0;
        for _ in 0..iterations {
            total += root.descendants(&arena).count();
        }
        total
    }

    /// 深度优先遍历测试
    #[wasm_bindgen]
    pub fn bench_dfs_traversal(depth: usize, children_per_node: usize, iterations: usize) -> usize {
        let mut arena: Arena<u32> = Arena::new();
        let root = arena.new_node(0);
        Self::build_tree_recursive(&mut arena, root, depth, children_per_node, 1);
        
        let mut total = 0;
        for _ in 0..iterations {
            total += root.traverse(&arena).count();
        }
        total
    }

    // ============ rkyv 零拷贝测试 ============

    /// 从 rkyv 数据加载并计算节点数
    #[wasm_bindgen]
    pub fn load_rkyv_node_count(data: &[u8]) -> usize {
        match Self::deserialize_arena(data) {
            Some(arena) => arena.count(),
            None => 0,
        }
    }

    /// 从 rkyv 数据加载后遍历所有后代
    #[wasm_bindgen]
    pub fn bench_rkyv_descendants(data: &[u8], iterations: usize) -> usize {
        let arena = match Self::deserialize_arena(data) {
            Some(a) => a,
            None => return 0,
        };
        
        let root = match Self::find_root(&arena) {
            Some(r) => r,
            None => return 0,
        };
        
        let mut total = 0;
        for _ in 0..iterations {
            total += root.descendants(&arena).count();
        }
        total
    }

    /// 从 rkyv 数据加载后进行 DFS 遍历
    #[wasm_bindgen]
    pub fn bench_rkyv_dfs(data: &[u8], iterations: usize) -> usize {
        let arena = match Self::deserialize_arena(data) {
            Some(a) => a,
            None => return 0,
        };
        
        let root = match Self::find_root(&arena) {
            Some(r) => r,
            None => return 0,
        };
        
        let mut total = 0;
        for _ in 0..iterations {
            total += root.traverse(&arena).count();
        }
        total
    }

    /// 仅测试反序列化性能
    #[wasm_bindgen]
    pub fn bench_rkyv_deserialize(data: &[u8]) -> usize {
        match Self::deserialize_arena(data) {
            Some(arena) => arena.count(),
            None => 0,
        }
    }

    // ============ 辅助函数 ============

    fn deserialize_arena(data: &[u8]) -> Option<Arena<u32>> {
        let archived = rkyv::access::<rkyv::Archived<Arena<u32>>, rancor::Error>(data).ok()?;
        rkyv::deserialize::<Arena<u32>, rancor::Error>(archived).ok()
    }

    fn find_root(arena: &Arena<u32>) -> Option<NodeId> {
        // 遍历所有节点索引，找到第一个没有父节点的节点
        for index in 0..arena.count() {
            if let Some(node_id) = arena.get_node_id_at(NonZeroUsize::new(index + 1)?) {
                if arena[node_id].parent().is_none() {
                    return Some(node_id);
                }
            }
        }
        None
    }
}
