/**
 * indextree WASM vs TypeScript Native 性能对比测试
 * 包含 rkyv 零拷贝加载测试
 */

import { Bench } from 'tinybench';
import { TsBenchmark } from './ts-native/tree.js';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
const NODE_COUNT = 100000;
const TREE_DEPTH = 10;
const CHILDREN_PER_NODE = 3;
const QUERY_ITERATIONS = 10000;

async function runBenchmarks() {
  console.log('🚀 indextree WASM vs TypeScript Native 性能对比\n');
  console.log('═'.repeat(60) + '\n');

  const WasmBenchmark = await loadWasm();
  if (!WasmBenchmark) return;

  // ============ Part 1: 批量操作测试 ============
  console.log('📦 Part 1: 批量操作测试（无 FFI 开销）\n');
  
  const bench1 = new Bench({ time: 2000 });

  bench1.add('WASM - 节点创建', () => {
    WasmBenchmark.bench_node_creation(NODE_COUNT);
  });

  bench1.add('TypeScript - 节点创建', () => {
    TsBenchmark.benchNodeCreation(NODE_COUNT);
  });

  bench1.add('WASM - 构建树', () => {
    WasmBenchmark.bench_build_tree(TREE_DEPTH, CHILDREN_PER_NODE);
  });

  bench1.add('TypeScript - 构建树', () => {
    TsBenchmark.benchBuildTree(TREE_DEPTH, CHILDREN_PER_NODE);
  });

  bench1.add('WASM - 后代遍历', () => {
    WasmBenchmark.bench_descendants_traversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  bench1.add('TypeScript - 后代遍历', () => {
    TsBenchmark.benchDescendantsTraversal(TREE_DEPTH, CHILDREN_PER_NODE, 100);
  });

  await bench1.run();
  printResults(bench1, '批量操作');

  // ============ Part 2: rkyv 零拷贝测试 ============
  console.log('\n' + '═'.repeat(60));
  console.log('\n📂 Part 2: rkyv 零拷贝加载测试\n');

  // 加载 rkyv 数据
  const dataDir = path.join(__dirname, '..', 'data');
  const data100kPath = path.join(dataDir, 'arena_100k.rkyv');
  const data1mPath = path.join(dataDir, 'arena_1m.rkyv');

  let data100k: Uint8Array | null = null;
  let data1m: Uint8Array | null = null;

  if (fs.existsSync(data100kPath)) {
    data100k = new Uint8Array(fs.readFileSync(data100kPath));
    console.log(`✅ 加载 arena_100k.rkyv: ${(data100k.length / 1024 / 1024).toFixed(2)} MB`);
    const nodeCount = WasmBenchmark.load_rkyv_node_count(data100k);
    console.log(`   节点数: ${nodeCount.toLocaleString()}\n`);
  } else {
    console.log('⚠️  arena_100k.rkyv 不存在，跳过 100k 测试');
  }

  if (fs.existsSync(data1mPath)) {
    data1m = new Uint8Array(fs.readFileSync(data1mPath));
    console.log(`✅ 加载 arena_1m.rkyv: ${(data1m.length / 1024 / 1024).toFixed(2)} MB`);
    const nodeCount = WasmBenchmark.load_rkyv_node_count(data1m);
    console.log(`   节点数: ${nodeCount.toLocaleString()}\n`);
  } else {
    console.log('⚠️  arena_1m.rkyv 不存在，跳过 1M 测试');
  }

  if (data100k) {
    console.log('--- 100k 节点数据测试 ---\n');
    const bench100k = new Bench({ time: 2000 });

    bench100k.add('WASM rkyv - 反序列化', () => {
      WasmBenchmark.bench_rkyv_deserialize(data100k!);
    });

    bench100k.add('WASM rkyv - 后代遍历 (10次)', () => {
      WasmBenchmark.bench_rkyv_descendants(data100k!, 10);
    });

    bench100k.add('WASM rkyv - DFS遍历 (10次)', () => {
      WasmBenchmark.bench_rkyv_dfs(data100k!, 10);
    });

    await bench100k.run();
    printRkyvResults(bench100k);
  }

  if (data1m) {
    console.log('\n--- 1M 节点数据测试 ---\n');
    const bench1m = new Bench({ time: 3000 });

    bench1m.add('WASM rkyv - 反序列化', () => {
      WasmBenchmark.bench_rkyv_deserialize(data1m!);
    });

    bench1m.add('WASM rkyv - 后代遍历 (5次)', () => {
      WasmBenchmark.bench_rkyv_descendants(data1m!, 5);
    });

    bench1m.add('WASM rkyv - DFS遍历 (5次)', () => {
      WasmBenchmark.bench_rkyv_dfs(data1m!, 5);
    });

    await bench1m.run();
    printRkyvResults(bench1m);
  }

  console.log('\n' + '═'.repeat(60));
  console.log('\n✅ 所有测试完成！');
}

function printResults(bench: Bench, title: string) {
  console.log(`📊 ${title} 结果:\n`);
  console.table(
    bench.tasks.map((task) => ({
      '测试名称': task.name,
      'ops/sec': task.result?.hz.toFixed(2),
      '平均耗时(ms)': task.result?.mean.toFixed(4),
    }))
  );

  console.log('\n📈 性能对比:\n');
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

function printRkyvResults(bench: Bench) {
  console.table(
    bench.tasks.map((task) => ({
      '测试名称': task.name,
      'ops/sec': task.result?.hz.toFixed(2),
      '平均耗时(ms)': task.result?.mean.toFixed(2),
    }))
  );
}

runBenchmarks().catch(console.error);
