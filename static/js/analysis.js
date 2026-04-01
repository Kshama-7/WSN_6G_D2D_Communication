// Analysis page JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeCharts();
    loadSensorData();
});

function initializeCharts() {
    // Efficiency Distribution Chart
    const efficiencyCtx = document.getElementById('efficiencyChart').getContext('2d');
    new Chart(efficiencyCtx, {
        type: 'bar',
        data: {
            labels: ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'],
            datasets: [{
                label: 'Sensor Count',
                data: [2, 5, 12, 25, 56],
                backgroundColor: [
                    '#dc3545',
                    '#ffc107',
                    '#17a2b8',
                    '#20c997',
                    '#28a745'
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Sensor Efficiency Distribution'
                }
            }
        }
    });

    // Demand Prediction Chart
    const demandCtx = document.getElementById('demandChart').getContext('2d');
    new Chart(demandCtx, {
        type: 'doughnut',
        data: {
            labels: ['High Demand', 'Medium Demand', 'Low Demand'],
            datasets: [{
                data: [25, 45, 30],
                backgroundColor: [
                    '#dc3545',
                    '#ffc107',
                    '#28a745'
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Data Transmission Demand Distribution'
                }
            }
        }
    });
}

function loadSensorData() {
    fetch('/api/sensor-data')
        .then(response => response.json())
        .then(data => {
            const tableBody = document.getElementById('sensorTableBody');
            tableBody.innerHTML = '';
            
            data.forEach(sensor => {
                const efficiency = Math.random() * 40 + 60; // Simulated efficiency
                const demandLevel = efficiency > 80 ? 'High' : efficiency > 60 ? 'Medium' : 'Low';
                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${sensor.sensor_id || 'N/A'}</td>
                    <td>${sensor.temp_C ? sensor.temp_C.toFixed(1) + '°C' : 'N/A'}</td>
                    <td>${sensor.hpa_div_4 || 'N/A'}</td>
                    <td>${sensor.batterylevel ? sensor.batterylevel.toFixed(1) + '%' : 'N/A'}</td>
                    <td>
                        <div class="progress">
                            <div class="progress-bar" style="width: ${efficiency}%">
                                ${efficiency.toFixed(1)}%
                            </div>
                        </div>
                    </td>
                    <td>
                        <span class="badge ${getDemandBadgeClass(demandLevel)}">
                            ${demandLevel}
                        </span>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        })
        .catch(error => {
            console.error('Error loading sensor data:', error);
        });
}

function getDemandBadgeClass(demand) {
    switch(demand) {
        case 'High': return 'bg-danger';
        case 'Medium': return 'bg-warning';
        case 'Low': return 'bg-success';
        default: return 'bg-secondary';
    }
}