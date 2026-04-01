class NetworkSimulation {
    constructor() {
        this.canvas = document.getElementById('simulationCanvas');
        if (!this.canvas) {
            console.error('Canvas element not found!');
            return;
        }
        
        this.ctx = this.canvas.getContext('2d');
        this.clusterHeads = [];
        this.regularNodes = [];
        this.edges = [];
        this.animationId = null;
        this.dataPackets = [];
        this.isSimulating = false;
        this.lastFrameTime = 0;
        this.simulationTime = 0;
        this.eventCounter = 0;
        
        // Network parameters that will change dynamically
        this.networkParams = {
            bandwidth: 100, // Mbps
            throughput: 0, // Current throughput
            delay: 0, // ms
            packetLoss: 0, // %
            networkLoad: 0, // %
            totalDataRate: 0
        };
        
        // Set fixed canvas size
        this.canvas.width = 800;
        this.canvas.height = 500;
        
        console.log('NetworkSimulation initialized');
    }

    startSimulation() {
        console.log('=== STARTING WSN SIMULATION ===');
        
        // Always stop existing simulation first
        this.stopSimulation();
        
        // Reset simulation time
        this.simulationTime = 0;
        this.eventCounter = 0;
        
        const clusterAlgo = document.getElementById('clusterAlgorithm').value;
        const pathAlgo = document.getElementById('pathAlgorithm').value;
        
        // Show loading state
        this.drawLoadingState();
        
        // Create new network topology
        setTimeout(() => {
            this.createNetworkTopology();
            this.isSimulating = true;
            this.lastFrameTime = performance.now();
            this.animate();
            this.showSuccess('New simulation started! Network parameters initialized.');
            this.addSimulationEvent('✓ Simulation started with ML-based clustering');
        }, 800);
    }

    createNetworkTopology() {
        console.log('Creating NEW WSN topology...');
        
        // Clear existing data
        this.clusterHeads = [];
        this.regularNodes = [];
        this.edges = [];
        this.dataPackets = [];

        // Generate RANDOM cluster head parameters
        this.clusterHeads = [
            this.createRandomClusterHead(0, 150, 100),
            this.createRandomClusterHead(1, 400, 120),
            this.createRandomClusterHead(2, 650, 100),
            this.createRandomClusterHead(3, 250, 350),
            this.createRandomClusterHead(4, 550, 350)
        ];

        // Create 15-25 random regular nodes
        const nodeCount = Math.floor(Math.random() * 11) + 15; // 15-25 nodes
        this.regularNodes = [];
        for (let i = 0; i < nodeCount; i++) {
            this.regularNodes.push(this.createRandomSensorNode(i));
        }

        // Assign nodes to clusters
        this.assignNodesToClusters();

        // Create backbone connections
        this.edges = [
            { source: 0, target: 1, type: 'backbone' },
            { source: 1, target: 2, type: 'backbone' },
            { source: 2, target: 4, type: 'backbone' },
            { source: 4, target: 3, type: 'backbone' },
            { source: 3, target: 0, type: 'backbone' },
            { source: 1, target: 3, type: 'backbone' }
        ];

        // Calculate optimal path based on current efficiencies
        this.calculateOptimalPath();

        // Initialize network parameters
        this.initializeNetworkParameters();

        this.updateMetrics();
        this.updateClusterHeadsList();
        this.updateExplanations();
    }

    createRandomClusterHead(id, x, y) {
        const efficiency = Math.floor(Math.random() * 41) + 60; // 60-100%
        const battery = Math.floor(Math.random() * 61) + 40; // 40-100%
        const temperature = Math.floor(Math.random() * 16) + 20; // 20-35°C
        const dataRate = Math.floor(Math.random() * 51) + 50; // 50-100 packets/sec
        
        // Calculate demand based on efficiency, battery, and random factors
        let demand, demandScore;
        const score = (efficiency * 0.4) + (battery * 0.3) + (dataRate * 0.3);
        
        if (score > 80) {
            demand = 'High';
            demandScore = Math.floor(Math.random() * 21) + 80; // 80-100
        } else if (score > 60) {
            demand = 'Medium';
            demandScore = Math.floor(Math.random() * 21) + 60; // 60-80
        } else {
            demand = 'Low';
            demandScore = Math.floor(Math.random() * 21) + 40; // 40-60
        }

        return {
            id: id,
            x: x,
            y: y,
            efficiency: efficiency,
            battery: battery,
            temperature: temperature,
            dataRate: dataRate,
            demand: demand,
            demandScore: demandScore,
            type: 'cluster-head',
            clusterMembers: [],
            dataLoad: 0,
            throughput: Math.floor(Math.random() * 101), // 0-100 Mbps
            delay: Math.floor(Math.random() * 51) + 10, // 10-60 ms
            packetLoss: Math.random() * 5 // 0-5%
        };
    }

    createRandomSensorNode(id) {
        const efficiency = Math.floor(Math.random() * 41) + 40; // 40-80%
        const battery = Math.floor(Math.random() * 71) + 30; // 30-100%
        
        return {
            id: id,
            x: Math.random() * 600 + 100,
            y: Math.random() * 300 + 80,
            efficiency: efficiency,
            battery: battery,
            type: 'sensor-node',
            clusterHead: null,
            dataGenerated: 0,
            dataRate: Math.floor(Math.random() * 21) + 10 // 10-30 packets/sec
        };
    }

    initializeNetworkParameters() {
        // Calculate initial network parameters based on cluster head efficiencies
        const avgEfficiency = this.clusterHeads.reduce((sum, ch) => sum + ch.efficiency, 0) / this.clusterHeads.length;
        const totalDataRate = this.clusterHeads.reduce((sum, ch) => sum + ch.dataRate, 0);
        
        this.networkParams = {
            bandwidth: 100,
            throughput: Math.floor(avgEfficiency),
            delay: Math.floor(100 - avgEfficiency),
            packetLoss: Math.max(0, (100 - avgEfficiency) / 20),
            networkLoad: Math.floor(Math.random() * 41) + 30,
            totalDataRate: totalDataRate
        };
    }

    assignNodesToClusters() {
        this.regularNodes.forEach(node => {
            let minDistance = Infinity;
            let nearestClusterHead = null;
            
            this.clusterHeads.forEach(ch => {
                const distance = this.calculateDistance(node.x, node.y, ch.x, ch.y);
                if (distance < minDistance && distance < 200) {
                    minDistance = distance;
                    nearestClusterHead = ch;
                }
            });
            
            if (nearestClusterHead) {
                node.clusterHead = nearestClusterHead.id;
                nearestClusterHead.clusterMembers.push(node.id);
            }
        });

        console.log('Cluster assignment completed:');
        this.clusterHeads.forEach(ch => {
            console.log(`CH${ch.id}: ${ch.efficiency}% eff, ${ch.demand} demand, ${ch.clusterMembers.length} members`);
        });
        
        this.addSimulationEvent(`✓ Cluster formation completed: ${this.clusterHeads.length} cluster heads with ${this.regularNodes.length} sensor nodes`);
    }

    calculateDistance(x1, y1, x2, y2) {
        return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    }

    calculateOptimalPath() {
        // Find path through highest efficiency cluster heads
        const sortedHeads = [...this.clusterHeads].sort((a, b) => b.efficiency - a.efficiency);
        this.optimalPath = sortedHeads.map(ch => ch.id).slice(0, 4);
        
        console.log('Optimal path calculated:', this.optimalPath.map(id => `CH${id}`).join(' → '));
        this.addSimulationEvent(`✓ Optimal path calculated: ${this.optimalPath.map(id => `CH${id}`).join(' → ')}`);
    }

    drawLoadingState() {
        this.ctx.fillStyle = '#f8f9fa';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.fillStyle = '#28a745';
        this.ctx.font = 'bold 20px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Initializing New Simulation...', this.canvas.width / 2, this.canvas.height / 2 - 30);
        
        this.ctx.fillStyle = '#6c757d';
        this.ctx.font = '14px Arial';
        this.ctx.fillText('Generating random network parameters', this.canvas.width / 2, this.canvas.height / 2);
        this.ctx.fillText('Calculating optimal routing paths', this.canvas.width / 2, this.canvas.height / 2 + 20);
        
        this.drawLoadingSpinner(this.canvas.width / 2, this.canvas.height / 2 + 50);
    }

    drawLoadingSpinner(x, y) {
        const time = Date.now() * 0.01;
        this.ctx.strokeStyle = '#28a745';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 15, time * 0.1, time * 0.1 + Math.PI * 1.5);
        this.ctx.stroke();
    }

    updateMetrics() {
        const totalNodes = this.clusterHeads.length + this.regularNodes.length;
        const avgEfficiency = this.clusterHeads.reduce((sum, ch) => sum + ch.efficiency, 0) / this.clusterHeads.length;
        const totalDataRate = this.clusterHeads.reduce((sum, ch) => sum + ch.dataRate, 0);
        
        // Update metrics panel
        const metrics = {
            totalDistance: `${this.networkParams.delay}ms`,
            currentAlgorithm: 'Dynamic Routing',
            activeNodes: totalNodes,
            qosScore: `${Math.min(100, avgEfficiency * 0.8 + 20).toFixed(1)}%`,
            networkBandwidth: `${this.networkParams.bandwidth} Mbps`,
            networkThroughput: `${this.networkParams.throughput} Mbps`,
            networkDelay: `${this.networkParams.delay} ms`,
            packetLoss: `${this.networkParams.packetLoss.toFixed(2)}%`,
            networkLoad: `${this.networkParams.networkLoad}%`,
            totalDataRate: `${totalDataRate} pkts/sec`
        };
        
        Object.keys(metrics).forEach(key => {
            const element = document.getElementById(key);
            if (element) {
                element.textContent = metrics[key];
            }
        });
    }

    updateClusterHeadsList() {
        const container = document.getElementById('clusterHeadsList');
        if (!container) return;
        
        container.innerHTML = '';
        
        this.clusterHeads.forEach(ch => {
            const div = document.createElement('div');
            div.className = 'cluster-item';
            div.innerHTML = `
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <strong class="text-primary">CH${ch.id}</strong><br>
                        <small>Eff: <b>${ch.efficiency}%</b></small><br>
                        <small>Batt: ${ch.battery}%</small><br>
                        <small>Members: ${ch.clusterMembers.length}</small>
                    </div>
                    <span class="badge ${this.getDemandBadgeClass(ch.demand)}">${ch.demand}</span>
                </div>
                <div class="mt-1">
                    <small class="text-muted">Demand Score: ${ch.demandScore}</small><br>
                    <small class="text-muted">Data: ${ch.dataRate} pkts/s</small><br>
                    <small class="text-muted">Load: ${ch.dataLoad} packets</small>
                </div>
            `;
            container.appendChild(div);
        });
    }

    getDemandBadgeClass(demand) {
        switch(demand) {
            case 'High': return 'bg-danger';
            case 'Medium': return 'bg-warning';
            case 'Low': return 'bg-success';
            default: return 'bg-secondary';
        }
    }

    updateExplanations() {
        const explanationContent = document.getElementById('explanationContent');
        const eventsLog = document.getElementById('eventsLog');
        
        if (!explanationContent || !eventsLog) return;
        
        // Update active explanations based on current simulation state
        this.updateActiveObjectives();
        
        // Add real-time events occasionally
        if (Math.random() < 0.1) {
            this.addRandomEvent();
        }
    }

    updateActiveObjectives() {
        const items = document.querySelectorAll('.explanation-item');
        items.forEach(item => item.classList.remove('active'));
        
        // Rotate through objectives every 3 seconds
        const activeIndex = Math.floor(this.simulationTime / 3) % 5;
        if (items[activeIndex]) {
            items[activeIndex].classList.add('active');
        }
        
        // Update QoS value
        const qosElement = document.getElementById('currentQoS');
        if (qosElement) {
            const avgEfficiency = this.clusterHeads.reduce((sum, ch) => sum + ch.efficiency, 0) / this.clusterHeads.length;
            qosElement.textContent = `${Math.min(100, avgEfficiency * 0.8 + 20).toFixed(1)}%`;
        }
    }

    addSimulationEvent(message) {
        const eventsLog = document.getElementById('eventsLog');
        if (!eventsLog) return;
        
        const eventItem = document.createElement('div');
        eventItem.className = 'event-item';
        
        // Determine event type based on message content
        let icon = '🔹';
        let color = 'text-info';
        
        if (message.includes('✓') || message.includes('completed')) {
            icon = '✅';
            color = 'text-success';
        } else if (message.includes('⚡') || message.includes('optimized')) {
            icon = '⚡';
            color = 'text-warning';
        } else if (message.includes('❌') || message.includes('failed')) {
            icon = '❌';
            color = 'text-danger';
        }
        
        eventItem.innerHTML = `<small class="${color}">${icon} ${message}</small>`;
        
        eventsLog.insertBefore(eventItem, eventsLog.firstChild);
        
        // Keep only last 8 events
        while (eventsLog.children.length > 8) {
            eventsLog.removeChild(eventsLog.lastChild);
        }
        
        this.eventCounter++;
    }

    addRandomEvent() {
        const events = [
            `Data packets routed through optimal path (Delay: ${this.networkParams.delay}ms)`,
            `Cluster head efficiencies updated (Avg: ${Math.round(this.clusterHeads.reduce((sum, ch) => sum + ch.efficiency, 0) / this.clusterHeads.length)}%)`,
            `Network throughput: ${this.networkParams.throughput} Mbps`,
            `Demand prediction model active (${this.clusterHeads.filter(ch => ch.demand === 'High').length} high-demand clusters)`,
            `Load balancing across ${this.clusterHeads.length} clusters`,
            `Battery levels monitored (Avg: ${Math.round(this.clusterHeads.reduce((sum, ch) => sum + ch.battery, 0) / this.clusterHeads.length)}%)`,
            `High-priority data transmission active`,
            `QoS optimization in progress (Current: ${Math.min(100, this.clusterHeads.reduce((sum, ch) => sum + ch.efficiency, 0) / this.clusterHeads.length * 0.8 + 20).toFixed(1)}%)`,
            `ML algorithms analyzing network patterns`,
            `Real-time parameter adjustment`,
            `Packet loss rate: ${this.networkParams.packetLoss.toFixed(2)}%`,
            `Network load: ${this.networkParams.networkLoad}%`,
            `Total data rate: ${this.networkParams.totalDataRate} packets/sec`,
            `Optimal path recalculated based on current conditions`
        ];
        
        const randomEvent = events[Math.floor(Math.random() * events.length)];
        this.addSimulationEvent(randomEvent);
    }

    animate(currentTime = 0) {
        if (!this.isSimulating) {
            console.log('Animation stopped');
            return;
        }
        
        const deltaTime = currentTime - this.lastFrameTime;
        this.lastFrameTime = currentTime;
        this.simulationTime += deltaTime / 1000;
        
        // Update network parameters dynamically (every 2 seconds)
        if (Math.floor(this.simulationTime) % 2 === 0) {
            this.updateDynamicParameters();
        }
        
        // Clear canvas
        this.ctx.fillStyle = '#f8f9fa';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw background grid
        this.drawGrid();
        
        // Draw network
        this.drawNetwork();
        
        // Simulate data transmission
        this.simulateDataTransmission();
        
        // Update displays periodically
        if (this.simulationTime % 1 < 0.016) {
            this.updateMetrics();
            this.updateClusterHeadsList();
            this.updateExplanations();
        }
        
        // Continue animation
        this.animationId = requestAnimationFrame((time) => this.animate(time));
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e9ecef';
        this.ctx.lineWidth = 0.5;
        
        // Draw vertical lines
        for (let x = 0; x <= this.canvas.width; x += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }
        
        // Draw horizontal lines
        for (let y = 0; y <= this.canvas.height; y += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    updateDynamicParameters() {
        // Randomly fluctuate network parameters
        this.networkParams.throughput = Math.max(10, Math.min(100, 
            this.networkParams.throughput + (Math.random() * 20 - 10)
        ));
        
        this.networkParams.delay = Math.max(5, Math.min(100,
            this.networkParams.delay + (Math.random() * 10 - 5)
        ));
        
        this.networkParams.packetLoss = Math.max(0, Math.min(5,
            this.networkParams.packetLoss + (Math.random() * 0.5 - 0.25)
        ));
        
        this.networkParams.networkLoad = Math.max(10, Math.min(90,
            this.networkParams.networkLoad + (Math.random() * 20 - 10)
        ));
        
        // Update cluster head parameters occasionally
        if (Math.random() < 0.3) {
            const randomCH = this.clusterHeads[Math.floor(Math.random() * this.clusterHeads.length)];
            randomCH.efficiency = Math.max(40, Math.min(100, randomCH.efficiency + (Math.random() * 10 - 5)));
            randomCH.battery = Math.max(10, randomCH.battery - (Math.random() * 2)); // Battery drains
            randomCH.dataLoad = Math.floor(Math.random() * 50);
            
            // Recalculate demand based on new efficiency
            this.updateClusterHeadDemand(randomCH);
        }
        
        // Recalculate total data rate
        this.networkParams.totalDataRate = this.clusterHeads.reduce((sum, ch) => sum + ch.dataRate, 0);
    }

    updateClusterHeadDemand(clusterHead) {
        const score = (clusterHead.efficiency * 0.4) + (clusterHead.battery * 0.3) + (clusterHead.dataRate * 0.3);
        
        if (score > 80) {
            clusterHead.demand = 'High';
            clusterHead.demandScore = Math.floor(Math.random() * 21) + 80;
        } else if (score > 60) {
            clusterHead.demand = 'Medium';
            clusterHead.demandScore = Math.floor(Math.random() * 21) + 60;
        } else {
            clusterHead.demand = 'Low';
            clusterHead.demandScore = Math.floor(Math.random() * 21) + 40;
        }
    }

    drawNetwork() {
        this.drawClusterConnections();
        this.drawBackboneConnections();
        this.drawOptimalPath();
        this.drawRegularNodes();
        this.drawClusterHeads();
        this.drawDataPackets();
    }

    drawClusterConnections() {
        this.ctx.strokeStyle = '#e9ecef';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([2, 2]);
        
        this.regularNodes.forEach(node => {
            if (node.clusterHead !== null) {
                const clusterHead = this.clusterHeads[node.clusterHead];
                this.ctx.beginPath();
                this.ctx.moveTo(node.x, node.y);
                this.ctx.lineTo(clusterHead.x, clusterHead.y);
                this.ctx.stroke();
            }
        });
        
        this.ctx.setLineDash([]);
    }

    drawBackboneConnections() {
        this.ctx.strokeStyle = '#28a745';
        this.ctx.lineWidth = 3;
        
        this.edges.forEach(edge => {
            const source = this.clusterHeads[edge.source];
            const target = this.clusterHeads[edge.target];
            
            if (source && target) {
                this.ctx.beginPath();
                this.ctx.moveTo(source.x, source.y);
                this.ctx.lineTo(target.x, target.y);
                this.ctx.stroke();
            }
        });
    }

    drawOptimalPath() {
        if (!this.optimalPath || this.optimalPath.length < 2) return;
        
        this.ctx.strokeStyle = '#dc3545';
        this.ctx.lineWidth = 4;
        this.ctx.setLineDash([5, 5]);
        
        for (let i = 0; i < this.optimalPath.length - 1; i++) {
            const source = this.clusterHeads[this.optimalPath[i]];
            const target = this.clusterHeads[this.optimalPath[i + 1]];
            
            this.ctx.beginPath();
            this.ctx.moveTo(source.x, source.y);
            this.ctx.lineTo(target.x, target.y);
            this.ctx.stroke();
        }
        
        this.ctx.setLineDash([]);
    }

    drawRegularNodes() {
        this.regularNodes.forEach(node => {
            this.ctx.fillStyle = this.getNodeColor(node.efficiency);
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, 6, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.strokeStyle = '#495057';
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
            
            this.ctx.fillStyle = '#fff';
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, 2, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    drawClusterHeads() {
        this.clusterHeads.forEach(ch => {
            const color = this.getNodeColor(ch.efficiency);
            const demandColor = this.getDemandColor(ch.demand);
            
            // Main circle
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.arc(ch.x, ch.y, 15, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Outer ring (demand indicator)
            this.ctx.strokeStyle = demandColor;
            this.ctx.lineWidth = 3;
            this.ctx.stroke();
            
            // CH label - Use contrasting color based on background
            const textColor = this.getContrastingColor(color);
            this.ctx.fillStyle = textColor;
            this.ctx.font = 'bold 12px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(`CH${ch.id}`, ch.x, ch.y);
            
            // Efficiency - Use contrasting color
            this.ctx.fillStyle = textColor;
            this.ctx.font = '10px Arial';
            this.ctx.fillText(`${ch.efficiency}%`, ch.x, ch.y + 15);
            
            // Flashing indicator for high demand
            const blink = Math.sin(Date.now() * 0.005) > 0;
            if (blink && ch.demand === 'High') {
                this.ctx.fillStyle = demandColor;
                this.ctx.beginPath();
                this.ctx.arc(ch.x, ch.y - 20, 4, 0, Math.PI * 2);
                this.ctx.fill();
                
                // Add glow effect
                this.ctx.shadowColor = demandColor;
                this.ctx.shadowBlur = 10;
                this.ctx.fill();
                this.ctx.shadowBlur = 0;
            }
        });
    }

    getContrastingColor(hexColor) {
        // Convert hex to RGB
        const r = parseInt(hexColor.slice(1, 3), 16);
        const g = parseInt(hexColor.slice(3, 5), 16);
        const b = parseInt(hexColor.slice(5, 7), 16);
        
        // Calculate luminance
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        
        // Return black or white based on luminance
        return luminance > 0.5 ? '#000000' : '#FFFFFF';
    }

    getNodeColor(efficiency) {
        if (efficiency >= 80) return '#28a745';
        if (efficiency >= 60) return '#ffc107';
        return '#dc3545';
    }

    getDemandColor(demand) {
        switch(demand) {
            case 'High': return '#dc3545';
            case 'Medium': return '#ffc107';
            case 'Low': return '#28a745';
            default: return '#6c757d';
        }
    }

    simulateDataTransmission() {
        // Sensor nodes generate data
        if (Math.random() < 0.15) {
            this.generateSensorData();
        }
        
        // Backbone data transmission
        if (Math.random() < 0.08 && this.optimalPath) {
            this.sendBackboneData();
        }
        
        this.updateDataPackets();
    }

    generateSensorData() {
        const randomNode = this.regularNodes[Math.floor(Math.random() * this.regularNodes.length)];
        if (randomNode.clusterHead !== null) {
            const clusterHead = this.clusterHeads[randomNode.clusterHead];
            
            this.dataPackets.push({
                x: randomNode.x,
                y: randomNode.y,
                targetX: clusterHead.x,
                targetY: clusterHead.y,
                progress: 0,
                speed: 0.01 + Math.random() * 0.01,
                color: '#6c757d',
                size: 3,
                type: 'sensor-to-ch'
            });
            
            randomNode.dataGenerated++;
            clusterHead.dataLoad = (clusterHead.dataLoad || 0) + 1;
        }
    }

    sendBackboneData() {
        if (this.optimalPath.length < 2) return;
        
        const startCH = this.clusterHeads[this.optimalPath[0]];
        const endCH = this.clusterHeads[this.optimalPath[this.optimalPath.length - 1]];
        
        this.dataPackets.push({
            x: startCH.x,
            y: startCH.y,
            targetX: endCH.x,
            targetY: endCH.y,
            progress: 0,
            speed: 0.02 + Math.random() * 0.01,
            color: '#dc3545',
            size: 4,
            type: 'backbone'
        });
    }

    updateDataPackets() {
        this.dataPackets = this.dataPackets.filter(packet => {
            packet.progress += packet.speed;
            
            if (packet.progress >= 1) {
                return false;
            }
            
            return true;
        });
    }

    drawDataPackets() {
        this.dataPackets.forEach(packet => {
            const currentX = packet.x + (packet.targetX - packet.x) * packet.progress;
            const currentY = packet.y + (packet.targetY - packet.y) * packet.progress;
            
            this.ctx.fillStyle = packet.color;
            this.ctx.beginPath();
            this.ctx.arc(currentX, currentY, packet.size, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Add trail effect for backbone packets
            if (packet.type === 'backbone') {
                this.ctx.strokeStyle = packet.color;
                this.ctx.lineWidth = 1;
                this.ctx.setLineDash([2, 2]);
                this.ctx.beginPath();
                this.ctx.moveTo(packet.x, packet.y);
                this.ctx.lineTo(currentX, currentY);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
            }
        });
    }

    stopSimulation() {
        console.log('=== STOPPING SIMULATION ===');
        this.isSimulating = false;
        
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        
        this.dataPackets = [];
        this.addSimulationEvent('❌ Simulation stopped by user');
    }

    showNotification(message, type) {
        // Remove existing notifications
        const existingAlerts = document.querySelectorAll('.simulation-alert');
        existingAlerts.forEach(alert => alert.remove());
        
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} simulation-alert alert-dismissible fade show`;
        alertDiv.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check' : 'info-circle'} me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        const container = document.querySelector('.container');
        container.insertBefore(alertDiv, container.firstChild);
        
        setTimeout(() => {
            if (alertDiv.parentNode) alertDiv.remove();
        }, 4000);
    }
}

// Global simulation instance
let simulation = null;

function initializeSimulation() {
    console.log('Initializing simulation...');
    simulation = new NetworkSimulation();
    
    // Auto-start after a short delay
    setTimeout(() => {
        if (simulation) {
            simulation.startSimulation();
        }
    }, 1500);
}

function startSimulation() {
    console.log('Start simulation called');
    if (simulation) {
        simulation.startSimulation();
    } else {
        initializeSimulation();
    }
}

function stopSimulation() {
    console.log('Stop simulation called');
    if (simulation) {
        simulation.stopSimulation();
    }
}

function restartSimulation() {
    console.log('Restart simulation called');
    stopSimulation();
    // Give time for cleanup before restarting
    setTimeout(() => {
        startSimulation();
    }, 300);
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM fully loaded - initializing simulation');
    initializeSimulation();
    
    // Add keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        if (e.key === ' ' || e.key === 's' || e.key === 'S') {
            e.preventDefault();
            startSimulation();
        } else if (e.key === 'x' || e.key === 'X') {
            e.preventDefault();
            stopSimulation();
        } else if (e.key === 'r' || e.key === 'R') {
            e.preventDefault();
            restartSimulation();
        }
    });
    
    console.log('Event listeners attached - use S=Start, X=Stop, R=Restart');
});

// Export for global access (optional)
window.NetworkSimulation = NetworkSimulation;
window.simulation = simulation;
window.startSimulation = startSimulation;
window.stopSimulation = stopSimulation;
window.restartSimulation = restartSimulation;