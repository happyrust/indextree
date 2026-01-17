/**
 * TypeScript 原生树实现 - 批量操作版本
 * 与 WASM 版本功能对等，用于公平性能对比
 */

interface TreeNode {
  id: number;
  value: number;
  parent: TreeNode | null;
  children: TreeNode[];
}

class NativeArena {
  nodes: TreeNode[] = [];
  private nextId = 0;

  newNode(value: number): TreeNode {
    const node: TreeNode = {
      id: this.nextId++,
      value,
      parent: null,
      children: [],
    };
    this.nodes.push(node);
    return node;
  }

  append(parent: TreeNode, child: TreeNode): void {
    child.parent = parent;
    parent.children.push(child);
  }

  count(): number {
    return this.nodes.length;
  }
}

/**
 * TypeScript 批量性能测试
 */
export class TsBenchmark {
  /**
   * 批量创建节点测试
   */
  static benchNodeCreation(nodeCount: number): number {
    const arena = new NativeArena();
    for (let i = 0; i < nodeCount; i++) {
      arena.newNode(i);
    }
    return arena.count();
  }

  /**
   * 批量构建树测试
   */
  static benchBuildTree(depth: number, childrenPerNode: number): number {
    const arena = new NativeArena();
    const root = arena.newNode(0);
    this.buildTreeRecursive(arena, root, depth, childrenPerNode, 1);
    return arena.count();
  }

  private static buildTreeRecursive(
    arena: NativeArena,
    parent: TreeNode,
    depth: number,
    childrenPerNode: number,
    value: number
  ): number {
    if (depth === 0) return value;
    let nextValue = value;
    for (let i = 0; i < childrenPerNode; i++) {
      const child = arena.newNode(nextValue);
      arena.append(parent, child);
      nextValue = this.buildTreeRecursive(arena, child, depth - 1, childrenPerNode, nextValue + 1);
    }
    return nextValue;
  }

  /**
   * 祖先查询测试
   */
  static benchAncestorsQuery(depth: number, childrenPerNode: number, iterations: number): number {
    const arena = new NativeArena();
    const root = arena.newNode(0);
    const leaf = this.buildTreeAndGetLeaf(arena, root, depth, childrenPerNode);

    let total = 0;
    for (let i = 0; i < iterations; i++) {
      total += this.countAncestors(leaf);
    }
    return total;
  }

  private static buildTreeAndGetLeaf(
    arena: NativeArena,
    parent: TreeNode,
    depth: number,
    childrenPerNode: number
  ): TreeNode {
    if (depth === 0) return parent;
    let lastLeaf = parent;
    for (let i = 0; i < childrenPerNode; i++) {
      const child = arena.newNode(depth * 10 + i);
      arena.append(parent, child);
      lastLeaf = this.buildTreeAndGetLeaf(arena, child, depth - 1, childrenPerNode);
    }
    return lastLeaf;
  }

  private static countAncestors(node: TreeNode): number {
    let count = 0;
    let current: TreeNode | null = node;
    while (current) {
      count++;
      current = current.parent;
    }
    return count;
  }

  /**
   * 后代遍历测试
   */
  static benchDescendantsTraversal(depth: number, childrenPerNode: number, iterations: number): number {
    const arena = new NativeArena();
    const root = arena.newNode(0);
    this.buildTreeRecursive(arena, root, depth, childrenPerNode, 1);

    let total = 0;
    for (let i = 0; i < iterations; i++) {
      total += this.countDescendants(root);
    }
    return total;
  }

  private static countDescendants(node: TreeNode): number {
    let count = 1;
    const stack = [...node.children];
    while (stack.length > 0) {
      const current = stack.pop()!;
      count++;
      stack.push(...current.children);
    }
    return count;
  }

  /**
   * 深度优先遍历测试（模拟 traverse 迭代器）
   */
  static benchDfsTraversal(depth: number, childrenPerNode: number, iterations: number): number {
    const arena = new NativeArena();
    const root = arena.newNode(0);
    this.buildTreeRecursive(arena, root, depth, childrenPerNode, 1);

    let total = 0;
    for (let i = 0; i < iterations; i++) {
      total += this.countTraverse(root);
    }
    return total;
  }

  private static countTraverse(root: TreeNode): number {
    // 模拟 Start/End 边遍历，每个节点访问两次
    let count = 0;
    const stack: { node: TreeNode; isStart: boolean }[] = [{ node: root, isStart: true }];
    while (stack.length > 0) {
      const { node, isStart } = stack.pop()!;
      count++;
      if (isStart) {
        stack.push({ node, isStart: false });
        for (let i = node.children.length - 1; i >= 0; i--) {
          stack.push({ node: node.children[i], isStart: true });
        }
      }
    }
    return count;
  }
}
