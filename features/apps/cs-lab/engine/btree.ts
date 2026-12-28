export interface BTreeNode {
  id: string;
  pageId: number;
  keys: number[];
  children: BTreeNode[];
  isLeaf: boolean;
}

export interface BTreeStep {
  label: string;
  detail: string;
  activeNodeIds: string[];
  highlightKey?: number;
  splitNodeId?: string;
  found?: boolean;
  tree: BTreeNode;
  pageReads: number;
}

export interface BTreeMeta {
  totalKeys: number;
  height: number;
  pageCount: number;
}

let pageSeq = 1;
let nodeSeq = 1;

function nextIds() {
  const pageId = pageSeq++;
  const id = `n-${nodeSeq++}`;
  return { id, pageId };
}

export function cloneTree(node: BTreeNode): BTreeNode {
  return {
    id: node.id,
    pageId: node.pageId,
    keys: [...node.keys],
    isLeaf: node.isLeaf,
    children: node.children.map(cloneTree),
  };
}

export function createEmptyBTree(): BTreeNode {
  pageSeq = 1;
  nodeSeq = 1;
  const { id, pageId } = nextIds();
  return { id, pageId, keys: [], children: [], isLeaf: true };
}

export function computeBTreeMeta(root: BTreeNode): BTreeMeta {
  let totalKeys = 0;
  let pageCount = 0;
  let maxDepth = 1;

  const walk = (node: BTreeNode, depth: number) => {
    pageCount += 1;
    totalKeys += node.keys.length;
    if (depth > maxDepth) maxDepth = depth;
    for (const child of node.children) walk(child, depth + 1);
  };
  walk(root, 1);

  return { totalKeys, height: maxDepth, pageCount };
}

export function getAllKeys(root: BTreeNode): number[] {
  const out: number[] = [];
  const walk = (node: BTreeNode) => {
    for (let i = 0; i < node.keys.length; i++) {
      if (!node.isLeaf && node.children[i]) walk(node.children[i]);
      out.push(node.keys[i]);
    }
    if (!node.isLeaf && node.children[node.keys.length]) {
      walk(node.children[node.keys.length]);
    }
  };
  walk(root);
  return out;
}

export function insertKeyWithTrace(
  root: BTreeNode,
  key: number,
  maxKeys: number
): { root: BTreeNode; steps: BTreeStep[]; inserted: boolean } {
  const working = cloneTree(root);
  const steps: BTreeStep[] = [];

  if (getAllKeys(working).includes(key)) {
    steps.push({
      label: `Key ${key} already exists`,
      detail: `Duplicate key ${key} is already stored in the index; no page was modified.`,
      activeNodeIds: [],
      highlightKey: key,
      tree: cloneTree(working),
      pageReads: 0,
    });
    return { root: working, steps, inserted: false };
  }

  let pageReads = 0;
  const splitNode = (parent: BTreeNode, childIdx: number) => {
    const child = parent.children[childIdx];
    const mid = Math.floor(child.keys.length / 2);
    const promotedKey = child.keys[mid];
    const { id: rightId, pageId: rightPageId } = nextIds();
    const rightNode: BTreeNode = {
      id: rightId,
      pageId: rightPageId,
      keys: child.keys.slice(mid + 1),
      children: child.isLeaf ? [] : child.children.slice(mid + 1),
      isLeaf: child.isLeaf,
    };
    child.keys = child.keys.slice(0, mid);
    if (!child.isLeaf) {
      child.children = child.children.slice(0, mid + 1);
    }

    parent.keys.splice(childIdx, 0, promotedKey);
    parent.children.splice(childIdx + 1, 0, rightNode);

    steps.push({
      label: `Split page P${child.pageId} → promote ${promotedKey}`,
      detail: `Page P${child.pageId} hit capacity (${maxKeys} keys). Median key ${promotedKey} moved up into P${parent.pageId}; right half became new page P${rightNode.pageId}.`,
      activeNodeIds: [parent.id, child.id, rightNode.id],
      highlightKey: promotedKey,
      splitNodeId: rightNode.id,
      tree: cloneTree(activeRoot),
      pageReads,
    });
  };

  let activeRoot = working;

  const insertInto = (node: BTreeNode) => {
    pageReads += 1;
    if (node.isLeaf) {
      let i = node.keys.length - 1;
      node.keys.push(key);
      while (i >= 0 && key < node.keys[i]) {
        node.keys[i + 1] = node.keys[i];
        i--;
      }
      node.keys[i + 1] = key;
      steps.push({
        label: `Insert ${key} into leaf P${node.pageId}`,
        detail: `Inserted key ${key} in sorted order inside leaf page P${node.pageId}.`,
        activeNodeIds: [node.id],
        highlightKey: key,
        tree: cloneTree(activeRoot),
        pageReads,
      });
      return;
    }

    let i = 0;
    while (i < node.keys.length && key > node.keys[i]) i++;
    steps.push({
      label: `Scan page P${node.pageId}`,
      detail:
        i < node.keys.length
          ? `${key} < ${node.keys[i]} — descending into child page P${node.children[i].pageId}.`
          : `${key} > ${node.keys[node.keys.length - 1]} — descending into rightmost page P${node.children[i].pageId}.`,
      activeNodeIds: [node.id],
      highlightKey: key,
      tree: cloneTree(activeRoot),
      pageReads,
    });

    insertInto(node.children[i]);

    if (node.children[i].keys.length > maxKeys) {
      splitNode(node, i);
    }
  };

  insertInto(activeRoot);

  if (activeRoot.keys.length > maxKeys) {
    const oldRoot = activeRoot;
    const { id: newRootId, pageId: newRootPageId } = nextIds();
    const newRoot: BTreeNode = {
      id: newRootId,
      pageId: newRootPageId,
      keys: [],
      children: [oldRoot],
      isLeaf: false,
    };
    activeRoot = newRoot;
    splitNode(newRoot, 0);
    steps[steps.length - 1] = {
      ...steps[steps.length - 1],
      label: `Root split → new root P${newRoot.pageId}`,
      detail: `Root P${oldRoot.pageId} overflowed (${maxKeys + 1} keys). Tree grew by 1 level with new root page P${newRoot.pageId} holding median key ${newRoot.keys[0]}.`,
      tree: cloneTree(activeRoot),
    };
  }

  return { root: activeRoot, steps, inserted: true };
}

export function searchKeyWithTrace(root: BTreeNode, target: number): BTreeStep[] {
  const steps: BTreeStep[] = [];
  let node: BTreeNode | undefined = root;
  let pageReads = 0;

  while (node) {
    pageReads += 1;
    let i = 0;
    while (i < node.keys.length && target > node.keys[i]) i++;

    if (i < node.keys.length && node.keys[i] === target) {
      steps.push({
        label: `Found ${target} in P${node.pageId}`,
        detail: `Key ${target} matched slot ${i} inside page P${node.pageId} after ${pageReads} page read${pageReads === 1 ? '' : 's'}.`,
        activeNodeIds: [node.id],
        highlightKey: target,
        found: true,
        tree: cloneTree(root),
        pageReads,
      });
      return steps;
    }

    if (node.isLeaf) {
      steps.push({
        label: `${target} not found`,
        detail: `Reached leaf page P${node.pageId} with no match after ${pageReads} page read${pageReads === 1 ? '' : 's'}.`,
        activeNodeIds: [node.id],
        highlightKey: target,
        found: false,
        tree: cloneTree(root),
        pageReads,
      });
      return steps;
    }

    const nextChild: BTreeNode = node.children[i];
    steps.push({
      label: `Compare at P${node.pageId}`,
      detail:
        i < node.keys.length
          ? `${target} < ${node.keys[i]} — follow pointer to child P${nextChild.pageId}.`
          : `${target} > ${node.keys[node.keys.length - 1]} — follow rightmost pointer to P${nextChild.pageId}.`,
      activeNodeIds: [node.id],
      highlightKey: target,
      tree: cloneTree(root),
      pageReads,
    });
    node = nextChild;
  }

  return steps;
}

export function buildBTreeFromKeys(keys: number[], maxKeys: number): BTreeNode {
  let root = createEmptyBTree();
  for (const k of keys) {
    root = insertKeyWithTrace(root, k, maxKeys).root;
  }
  return root;
}
