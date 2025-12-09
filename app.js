(() => {
  // --- Initial Data (matches the React example) ---
  let processes = [
    { id: 1, name: 'Process A', priority: 3, cpuDemand: 30, memoryDemand: 40, cpuAllocated: 20, memoryAllocated: 30, status: 'running', executionTime: 0 },
    { id: 2, name: 'Process B', priority: 2, cpuDemand: 50, memoryDemand: 30, cpuAllocated: 30, memoryAllocated: 25, status: 'running', executionTime: 0 },
    { id: 3, name: 'Process C', priority: 1, cpuDemand: 40, memoryDemand: 50, cpuAllocated: 25, memoryAllocated: 35, status: 'running', executionTime: 0 },
    { id: 4, name: 'Process D', priority: 4, cpuDemand: 20, memoryDemand: 40, cpuAllocated: 18, memoryAllocated: 30, status: 'running', executionTime: 0 }
  ];

  const systemStats = {
    totalCPU: 100,
    totalMemory: 100,
    usedCPU: 0,
    usedMemory: 0,
    throughput: 0,
    bottlenecks: []
  };

  // DOM refs
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');

  const cpuValue = document.getElementById('cpuValue');
  const cpuBar = document.getElementById('cpuBar');
  const memValue = document.getElementById('memValue');
  const memBar = document.getElementById('memBar');

  const throughputEl = document.getElementById('throughput');
  const activeProcEl = document.getElementById('activeProc');
  const bottlenecksEl = document.getElementById('bottlenecks');

  const processContainer = document.getElementById('processContainer');

  const nameInput = document.getElementById('nameInput');
  const priorityInput = document.getElementById('priorityInput');
  const cpuInput = document.getElementById('cpuInput');
  const memInput = document.getElementById('memInput');

  const pVal = document.getElementById('pVal');
  const cpuVal = document.getElementById('cpuVal');
  const memVal2 = document.getElementById('memVal2');

  const addBtn = document.getElementById('addBtn');
  const logBox = document.getElementById('logBox');

  let isRunning = false;
  let simInterval = null;
  let nextId = 4;
  const logs = [];

  // --- Utility helpers ---
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function nowTime() { return new Date().toLocaleTimeString(); }
  function addLog(message) {
    logs.unshift({ time: nowTime(), message });
    if (logs.length > 100) logs.pop();
    renderLogs();
  }

  // --- Allocation algorithm (converted from React) ---
  function allocateResources(procs) {
    const totalCPU = systemStats.totalCPU;
    const totalMemory = systemStats.totalMemory;

    const active = procs.filter(p => p.status === 'running');
    if (active.length === 0) {
      // zero allocations when nothing running
      return procs.map(p => ({ ...p, cpuAllocated: 0, memoryAllocated: 0 }));
    }

    const totalCPUDemand = active.reduce((s, p) => s + p.cpuDemand, 0);
    const totalMemoryDemand = active.reduce((s, p) => s + p.memoryDemand, 0);

    const bottlenecks = [];
    if (totalCPUDemand > totalCPU) bottlenecks.push('CPU');
    if (totalMemoryDemand > totalMemory) bottlenecks.push('Memory');

    const totalPriorityWeight = active.reduce((s, p) => s + p.priority, 0) || 1;

    return procs.map(proc => {
      if (proc.status !== 'running') return { ...proc, cpuAllocated: 0, memoryAllocated: 0 };

      let cpuAlloc, memAlloc;

      if (totalCPUDemand <= totalCPU) {
        cpuAlloc = proc.cpuDemand;
      } else {
        const priorityFactor = proc.priority / totalPriorityWeight;
        const baseCPU = (proc.cpuDemand / totalCPUDemand) * totalCPU;
        cpuAlloc = Math.min(proc.cpuDemand, baseCPU * (1 + priorityFactor * 0.5));
      }

      if (totalMemoryDemand <= totalMemory) {
        memAlloc = proc.memoryDemand;
      } else {
        const priorityFactor = proc.priority / totalPriorityWeight;
        const baseMem = (proc.memoryDemand / totalMemoryDemand) * totalMemory;
        memAlloc = Math.min(proc.memoryDemand, baseMem * (1 + priorityFactor * 0.5));
      }

      return { ...proc, cpuAllocated: round1(cpuAlloc), memoryAllocated: round1(memAlloc) };
    });
  }

  // --- Rendering functions ---
  function renderSystemStats() {
    cpuValue.textContent = systemStats.usedCPU + '%';
    cpuBar.style.width = systemStats.usedCPU + '%';
    memValue.textContent = systemStats.usedMemory + '%';
    memBar.style.width = systemStats.usedMemory + '%';

    throughputEl.textContent = systemStats.throughput.toFixed(2);
    activeProcEl.textContent = processes.filter(p => p.status === 'running').length;
    bottlenecksEl.textContent = systemStats.bottlenecks.length ? systemStats.bottlenecks.join(', ') : 'None';
  }

  function createProcessCard(p) {
    const wrapper = document.createElement('div');
    wrapper.className = 'processCard';
    wrapper.dataset.id = p.id;

    const header = document.createElement('div');
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';

    const titleBlock = document.createElement('div');
    const title = document.createElement('div');
    title.style.fontWeight = '700';
    title.textContent = p.name;
    const sub = document.createElement('div');
    sub.style.opacity = '0.8';
    sub.style.fontSize = '13px';
    sub.textContent = `Priority: ${p.priority} | Status: ${p.status}`;

    titleBlock.appendChild(title);
    titleBlock.appendChild(sub);

    const btns = document.createElement('div');

    const toggleBtn = document.createElement('button');
    toggleBtn.textContent = p.status === 'running' ? 'Pause' : 'Start';
    toggleBtn.style.marginRight = '6px';
    toggleBtn.onclick = () => {
      toggleProcessStatus(p.id);
    };

    const removeBtn = document.createElement('button');
    removeBtn.textContent = 'Remove';
    removeBtn.onclick = () => removeProcess(p.id);

    btns.appendChild(toggleBtn);
    btns.appendChild(removeBtn);

    header.appendChild(titleBlock);
    header.appendChild(btns);

    // demands and bars
    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = '1fr 1fr';
    grid.style.gap = '8px';
    grid.style.marginTop = '10px';

    // CPU block
    const cpuBlock = document.createElement('div');
    const cpuText = document.createElement('div');
    cpuText.style.fontSize = '13px';
    cpuText.textContent = `CPU Demand: ${p.cpuDemand.toFixed(1)}% — Allocated: ${p.cpuAllocated.toFixed(1)}%`;
    const cpuBarWrap = document.createElement('div');
    cpuBarWrap.style.background = '#334155';
    cpuBarWrap.style.height = '8px';
    cpuBarWrap.style.borderRadius = '6px';
    cpuBarWrap.style.marginTop = '6px';
    const cpuInner = document.createElement('div');
    const ratioCPU = p.cpuDemand > 0 ? clamp((p.cpuAllocated / p.cpuDemand) * 100, 0, 100) : 0;
    cpuInner.style.width = ratioCPU + '%';
    cpuInner.style.height = '8px';
    cpuInner.style.borderRadius = '6px';
    cpuInner.style.background = '#22c55e';
    cpuBarWrap.appendChild(cpuInner);
    cpuBlock.appendChild(cpuText);
    cpuBlock.appendChild(cpuBarWrap);

    // Memory block
    const memBlock = document.createElement('div');
    const memText = document.createElement('div');
    memText.style.fontSize = '13px';
    memText.textContent = `Memory Demand: ${p.memoryDemand.toFixed(1)}% — Allocated: ${p.memoryAllocated.toFixed(1)}%`;
    const memBarWrap = document.createElement('div');
    memBarWrap.style.background = '#334155';
    memBarWrap.style.height = '8px';
    memBarWrap.style.borderRadius = '6px';
    memBarWrap.style.marginTop = '6px';
    const memInner = document.createElement('div');
    const ratioMem = p.memoryDemand > 0 ? clamp((p.memoryAllocated / p.memoryDemand) * 100, 0, 100) : 0;
    memInner.style.width = ratioMem + '%';
    memInner.style.height = '8px';
    memInner.style.borderRadius = '6px';
    memInner.style.background = '#7c3aed';
    memBarWrap.appendChild(memInner);
    memBlock.appendChild(memText);
    memBlock.appendChild(memBarWrap);

    // Execution time
    const exec = document.createElement('div');
    exec.style.marginTop = '10px';
    exec.style.opacity = '0.85';
    exec.style.fontSize = '13px';
    exec.textContent = `Execution Time: ${p.executionTime.toFixed(1)}s`;

    grid.appendChild(cpuBlock);
    grid.appendChild(memBlock);

    wrapper.appendChild(header);
    wrapper.appendChild(grid);
    wrapper.appendChild(exec);

    return wrapper;
  }

  function renderProcesses() {
    processContainer.innerHTML = '';
    // show running first then others (optional)
    processes.forEach(p => {
      const card = createProcessCard(p);
      processContainer.appendChild(card);
    });
  }

  function renderLogs() {
    logBox.innerHTML = '';
    for (let entry of logs.slice(0, 100)) {
      const d = document.createElement('div');
      d.style.fontSize = '13px';
      d.style.marginBottom = '6px';
      d.style.opacity = '0.9';
      d.innerHTML = `<span style="opacity:0.6">[${entry.time}]</span> ${entry.message}`;
      logBox.appendChild(d);
    }
  }

  // --- Simulation step (runs every tick when isRunning) ---
  function simStep() {
    // 1) allocate resources
    processes = allocateResources(processes);

    // 2) update execution time and randomly vary demands
    processes = processes.map(proc => {
      if (proc.status === 'running') {
        const cpuFactor = proc.cpuAllocated / Math.max(1, proc.cpuDemand);
        const memFactor = proc.memoryAllocated / Math.max(1, proc.memoryDemand);
        const efficiency = cpuFactor * memFactor;

        const cpuVariation = (Math.random() - 0.5) * 10; // -5..+5
        const memVariation = (Math.random() - 0.5) * 10;

        return {
          ...proc,
          executionTime: proc.executionTime + efficiency,
          cpuDemand: clamp(proc.cpuDemand + cpuVariation, 10, 80),
          memoryDemand: clamp(proc.memoryDemand + memVariation, 10, 80)
        };
      }
      return { ...proc };
    });

    // 3) update systemStats based on currently allocated values
    const active = processes.filter(p => p.status === 'running');
    const usedCPU = active.reduce((s, p) => s + p.cpuAllocated, 0);
    const usedMemory = active.reduce((s, p) => s + p.memoryAllocated, 0);

    const totalCPUDemand = active.reduce((s, p) => s + p.cpuDemand, 0);
    const totalMemoryDemand = active.reduce((s, p) => s + p.memoryDemand, 0);

    let bottlenecks = [];
    if (totalCPUDemand > systemStats.totalCPU) bottlenecks.push('CPU');
    if (totalMemoryDemand > systemStats.totalMemory) bottlenecks.push('Memory');

    const throughput = active.reduce((s, p) => {
      const cpuFrac = p.cpuDemand > 0 ? (p.cpuAllocated / p.cpuDemand) : 0;
      const memFrac = p.memoryDemand > 0 ? (p.memoryAllocated / p.memoryDemand) : 0;
      return s + (cpuFrac * memFrac);
    }, 0);

    systemStats.usedCPU = round1(clamp(usedCPU, 0, systemStats.totalCPU));
    systemStats.usedMemory = round1(clamp(usedMemory, 0, systemStats.totalMemory));
    systemStats.throughput = round1(throughput);
    systemStats.bottlenecks = bottlenecks;

    // 4) render everything
    renderProcesses();
    renderSystemStats();
  }

  // --- Controls ---
  function startSimulation() {
    if (isRunning) return;
    isRunning = true;
    startBtn.textContent = 'Pause';
    addLog('Simulation started');
    simInterval = setInterval(simStep, 500);
  }

  function pauseSimulation() {
    if (!isRunning) return;
    isRunning = false;
    startBtn.textContent = 'Start';
    if (simInterval) clearInterval(simInterval);
    simInterval = null;
    addLog('Simulation paused');
  }

  function toggleSimulation() {
    if (isRunning) pauseSimulation();
    else startSimulation();
  }

  function resetSimulation() {
    pauseSimulation();
    // reset processes to initial
    processes = [
      { id: 1, name: 'Process A', priority: 3, cpuDemand: 30, memoryDemand: 40, cpuAllocated: 20, memoryAllocated: 30, status: 'running', executionTime: 0 },
      { id: 2, name: 'Process B', priority: 2, cpuDemand: 50, memoryDemand: 30, cpuAllocated: 30, memoryAllocated: 25, status: 'running', executionTime: 0 },
      { id: 3, name: 'Process C', priority: 1, cpuDemand: 40, memoryDemand: 50, cpuAllocated: 25, memoryAllocated: 35, status: 'running', executionTime: 0 },
      { id: 4, name: 'Process D', priority: 4, cpuDemand: 20, memoryDemand: 40, cpuAllocated: 18, memoryAllocated: 30, status: 'running', executionTime: 0 }
    ];
    nextId = 4;
    logs.length = 0;
    systemStats.usedCPU = 0;
    systemStats.usedMemory = 0;
    systemStats.throughput = 0;
    systemStats.bottlenecks = [];
    renderProcesses();
    renderSystemStats();
    renderLogs();
    addLog('System reset to defaults');
  }

  // --- Process actions ---
  function addProcessFromForm() {
    const name = nameInput.value.trim();
    if (!name) {
      alert('Enter process name');
      return;
    }
    const proc = {
      id: nextId++,
      name,
      priority: parseInt(priorityInput.value),
      cpuDemand: parseFloat(cpuInput.value),
      memoryDemand: parseFloat(memInput.value),
      cpuAllocated: 0,
      memoryAllocated: 0,
      status: 'running',
      executionTime: 0
    };
    processes.push(proc);
    addLog(`Added ${proc.name} (Priority: ${proc.priority})`);
    // reset form
    nameInput.value = '';
    priorityInput.value = 2;
    cpuInput.value = 30;
    memInput.value = 30;
    pVal.textContent = '2';
    cpuVal.textContent = '30';
    memVal2.textContent = '30';
    renderProcesses();
  }

  function removeProcess(id) {
    const idx = processes.findIndex(p => p.id === id);
    if (idx === -1) return;
    const proc = processes[idx];
    processes.splice(idx, 1);
    addLog(`Removed ${proc.name}`);
    renderProcesses();
    renderSystemStats();
  }

  function toggleProcessStatus(id) {
    processes = processes.map(p => p.id === id ? { ...p, status: p.status === 'running' ? 'paused' : 'running' } : p);
    const proc = processes.find(p => p.id === id);
    addLog(`${proc.name} ${proc.status === 'running' ? 'resumed' : 'paused'}`);
    renderProcesses();
    renderSystemStats();
  }

  // --- Input bindings ---
  priorityInput.addEventListener('input', () => { pVal.textContent = priorityInput.value; });
  cpuInput.addEventListener('input', () => { cpuVal.textContent = cpuInput.value; });
  memInput.addEventListener('input', () => { memVal2.textContent = memInput.value; });

  addBtn.addEventListener('click', addProcessFromForm);
  startBtn.addEventListener('click', toggleSimulation);
  resetBtn.addEventListener('click', resetSimulation);

  // initial render
  renderProcesses();
  renderSystemStats();
  renderLogs();

  // expose a few helpers for console debugging (optional)
  window._sim = {
    getProcesses: () => processes,
    allocateResources,
    step: simStep,
    start: startSimulation,
    pause: pauseSimulation,
    reset: resetSimulation,
    addLog
  };

})();