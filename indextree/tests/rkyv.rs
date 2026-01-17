//! rkyv serialization tests
#![cfg(feature = "rkyv")]

use indextree::Arena;
use rkyv::{rancor::Error, to_bytes, from_bytes};

#[test]
fn test_rkyv_serialize_deserialize() {
    // 创建测试数据
    let mut arena: Arena<String> = Arena::new();
    let root = arena.new_node("root".to_string());
    let child1 = arena.new_node("child1".to_string());
    let child2 = arena.new_node("child2".to_string());
    root.append(child1, &mut arena);
    root.append(child2, &mut arena);

    // 序列化
    let bytes = to_bytes::<Error>(&arena).expect("failed to serialize");

    // 反序列化
    let deserialized: Arena<String> = from_bytes::<Arena<String>, Error>(&bytes)
        .expect("failed to deserialize");
    assert_eq!(deserialized.count(), 3);
}

#[test]
fn test_rkyv_empty_arena() {
    let arena: Arena<i32> = Arena::new();

    // 序列化空 arena
    let bytes = to_bytes::<Error>(&arena).expect("failed to serialize");

    // 反序列化
    let deserialized: Arena<i32> = from_bytes::<Arena<i32>, Error>(&bytes)
        .expect("failed to deserialize");
    assert_eq!(deserialized.count(), 0);
}

#[test]
fn test_rkyv_with_removed_nodes() {
    let mut arena: Arena<i32> = Arena::new();
    let n1 = arena.new_node(1);
    let n2 = arena.new_node(2);
    let n3 = arena.new_node(3);
    n1.append(n2, &mut arena);
    n1.append(n3, &mut arena);
    
    // 移除一个节点
    n2.remove(&mut arena);

    // 序列化
    let bytes = to_bytes::<Error>(&arena).expect("failed to serialize");

    // 反序列化
    let deserialized: Arena<i32> = from_bytes::<Arena<i32>, Error>(&bytes)
        .expect("failed to deserialize");
    
    // 验证结构保持
    assert_eq!(deserialized.count(), 3); // count 包含已移除节点
}
