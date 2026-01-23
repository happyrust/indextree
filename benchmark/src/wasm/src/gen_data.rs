//! 数据生成工具：生成 rkyv 序列化的树数据文件

use indextree::{Arena, NodeId};
use rkyv::ser::allocator::ArenaHandle;
use rkyv::ser::Serializer;
use rkyv::{api::high::to_bytes_in, rancor, ser::allocator::Arena as RkyvArena};
use std::env;
use std::fs::File;
use std::io::Write;

fn build_balanced_tree(arena: &mut Arena<u32>, parent: NodeId, depth: usize, children_per_node: usize, mut value: u32) -> u32 {
    if depth == 0 {
        return value;
    }
    for _ in 0..children_per_node {
        let child = arena.new_node(value);
        parent.append(child, arena);
        value += 1;
        value = build_balanced_tree(arena, child, depth - 1, children_per_node, value);
    }
    value
}

fn main() {
    let args: Vec<String> = env::args().collect();
    
    // 解析参数
    let mut nodes = 100_000usize;
    let mut output = String::from("arena.rkyv");
    
    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--nodes" | "-n" => {
                if i + 1 < args.len() {
                    nodes = args[i + 1].parse().unwrap_or(100_000);
                    i += 1;
                }
            }
            "--output" | "-o" => {
                if i + 1 < args.len() {
                    output = args[i + 1].clone();
                    i += 1;
                }
            }
            _ => {}
        }
        i += 1;
    }
    
    println!("生成 {} 节点的树...", nodes);
    
    // 计算树参数：深度和每节点子节点数
    // 目标节点数 = sum(children^i) for i in 0..depth = (children^depth - 1) / (children - 1)
    let children_per_node = 4;
    let depth = (nodes as f64).log(children_per_node as f64).ceil() as usize;
    
    let mut arena: Arena<u32> = Arena::new();
    let root = arena.new_node(0);
    build_balanced_tree(&mut arena, root, depth, children_per_node, 1);
    
    println!("实际节点数: {}", arena.count());
    println!("树深度: {}", depth);
    
    // 序列化
    println!("序列化中...");
    let bytes = rkyv::to_bytes::<rancor::Error>(&arena).expect("序列化失败");
    
    // 写入文件
    let mut file = File::create(&output).expect("创建文件失败");
    file.write_all(&bytes).expect("写入文件失败");
    
    println!("已保存到 {} ({} bytes)", output, bytes.len());
}
