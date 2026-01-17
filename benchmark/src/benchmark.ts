/**
 * indextree WASM vs TypeScript Native 性能对比测试
 * 批量化版本：整个测试场景在各自运行时内完成，避免 FFI 开销干扰
 */

import { Bench } from 'tinybench';
import { TsBenchmark } from './ts-native/tree.js';

// 动态导入 WASM 模块
const loadWasm = async () => {
  try {
    const wasm = await import('../pkg/indextree_wasm.js');
    return wasm.WasmBenchmark;
  } catch (e) {
    console.error('⚠️  WASM 模块加载失败，请先运行: npm run build:wasm');
    console.error(e);
    return null;
  }
};

// 测试参数
const NODE_COUNT = 100000;     // 节点创建测试的节点数
const TREE_DEPTH = 10;         // 树深度
const CHILDREN_PER_NODE = 3;   // 每节点子节点数
const QUERY_ITERATIONS = 10000; // 查询/遍历迭代次数

async function runBenchmarks() {
  console.log('🚀 indextree WASM vs TypeScript Native 性能对比（批量化版本）\n');
  console.log('测试设计：整个操作在各自运行时内完成，单次 WASM 调用 vs 纯 JS 执行\n');
  console.log(`配置:`);
  console.log(`  - 节点创建: ${NODE_COUNT.toLocaleString()} 节点`);
  console.log(`  - 树构建: 深度 ${TREE_DEPTH}, 每节点 ${CHILDREN_PER_NODE} 子节点`);
  console.log(`  - 查询迭代: ${QUERY_ITERATIONS.toLocaleString()} 次\n`);

  const WasmBenchmark = await loadWasm();
  if (!WasmBenchmark) return;

  const bench = new Bench({ time: 2000 });

  // ============ 测试 1: 批量节点创建 ============
  bench.add('WASM - 节点创建', () => {
    WasmBenchmark.bench_node_creation(NODE_COUNT);
  });

  bench.add('TypeScript - 节点创建', () => {
    TsBenchmark.benchNodeCreation(NODE_COUNT);
  });

  // ============ 测试 2: 批量构建树 ============
  bench.add('WASM - 构建树', () => {
    WasmBenchmark.bench_build_tree(TREE_DEPTH, CHILDREN_PER_NODE);
  });

  bench.add('TypeScript - 构建树', () => {
    TsBenchmark.benchBuildTree(TREE_DEPTH, CHILDREN_PER_NODE);
  });

  // ============ 测试 3: 祖先查询（含迭代） ============
  bench.add('WASM - 祖先查询', () => {
    WasmBenchmark.bench_ancestors_query(TREE_DEPTH, CHILDREN_PER_NODE, QUERY_ITERATIONS);
  });

  bench.add('TypeScript - 祖先查询', () => {
    TsBenchmark.benchAncestorsQuery(TREE_DEPTH, CHILDREN_PER_NODE, QUERY_ITERATIONS);
  });

  // ============ 测试 4: 后代遍历 ============
  bench.add('WASM - 后代遍历', () => {
    WasmBenchmark.bench_descendants_traversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  bench.add('TypeScript - 后代遍历', () => {
    TsBenchmark.benchDescendantsTraversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  // ============ 测试 5: 深度优先遍历 ============
  bench.add('WASM - DFS遍历', () => {
    WasmBenchmark.bench_dfs_traversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  bench.add('TypeScript - DFS遍历', () => {
    TsBenchmark.benchDfsTraversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  // 运行测试
  console.log('⏱️  运行基准测试...\n');
  await bench.run();

  // 输出结果
  console.log('📊 测试结果:\n');
  console.table(
    bench.tasks.map((task) => ({
      '测试名称': task.name,
      'ops/sec': task.result?.hz.toFixed(2),
      '平均耗时(ms)': task.result?.mean.toFixed(4),
      '样本数': task.result?.samples.length,
    }))
  );

  // 对比分析
  console.log('\n📈 性能对比分析:\n');
  const tasks = bench.tasks;
  for (let i = 0; i < tasks.length; i += 2) {
    const wasmTask = tasks[i];
    const tsTask = tasks[i + 1];
    if (wasmTask && tsTask && wasmTask.result && tsTask.result) {
      const ratio = wasmTask.result.hz / tsTask.result.hz;
      const testName = wasmTask.name.replace('WASM - ', '');
      const faster = ratio > 1 ? 'WASM' : 'TypeScript';
      const speedup = ratio > 1 ? ratio : 1 / ratio;
      console.log(`  ${testName}: ${faster} 快 ${speedup.toFixed(2)}x`);
    }
  }
}

runBenchmarks().catch(console.error);
