from flask import Flask, render_template, request, redirect, url_for, flash, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, UserMixin, login_user, login_required, logout_user, current_user
from werkzeug.security import generate_password_hash, check_password_hash
import pandas as pd
import joblib
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
from sklearn.cluster import KMeans, AgglomerativeClustering
from sklearn.ensemble import RandomForestRegressor
from scipy.spatial import distance_matrix
import networkx as nx
import io
import base64
import os
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config['SECRET_KEY'] = 'your-secret-key-here-change-in-production'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///users.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

# Global variables for models and data
model = None
new_data = None
attack_model = None
scaler = None
label_encoder = None

def initialize_app():
    """Initialize ML models and data"""
    global model, new_data, attack_model, scaler, label_encoder
    
    try:
        # Try to load existing model and data
        if os.path.exists('model.pkl') and os.path.exists('test_final.csv'):
            model = joblib.load('model.pkl')
            new_data = pd.read_csv('test_final.csv')
            logger.info("Successfully loaded efficiency model and data")
        else:
            # Generate sample data if files don't exist
            logger.info("Generating sample data...")
            generate_sample_data()
            model = joblib.load('model.pkl')
            new_data = pd.read_csv('test_final.csv')
            logger.info("Sample data generated successfully")
            
    except Exception as e:
        logger.error(f"Error initializing efficiency model: {e}")
        create_fallback_data()
    
    # Load attack detection model with fallback
    try:
        if (os.path.exists('attack_model.pkl') and 
            os.path.exists('scaler.pkl') and 
            os.path.exists('label_encoder.pkl')):
            
            attack_model = joblib.load('attack_model.pkl')
            scaler = joblib.load('scaler.pkl')
            label_encoder = joblib.load('label_encoder.pkl')
            logger.info("Successfully loaded attack detection model")
            
        else:
            logger.warning("Attack detection model files not found. Creating fallback...")
            create_fallback_attack_model()
            
    except Exception as e:
        logger.error(f"Error loading attack detection model: {e}")
        create_fallback_attack_model()

def create_fallback_attack_model():
    """Create a simple fallback attack detection model"""
    global attack_model, scaler, label_encoder
    
    class FallbackAttackModel:
        def predict(self, X):
            # Simple rule-based fallback
            if X[0][3] > 100:  # If Dist_To_CH > 100
                return [1]  # Potential attack
            elif X[0][11] > 50 and X[0][12] < 10:  # High DATA_S, low DATA_R
                return [2]  # Blackhole pattern
            else:
                return [0]  # Normal
    
    class FallbackScaler:
        def transform(self, X):
            return X  # Identity transformation
    
    class FallbackLabelEncoder:
        def inverse_transform(self, labels):
            attack_types = ['Normal', 'Blackhole', 'Grayhole', 'Flooding', 'TDMA', 'Schedule']
            return [attack_types[label] if label < len(attack_types) else 'Unknown' for label in labels]
    
    attack_model = FallbackAttackModel()
    scaler = FallbackScaler()
    label_encoder = FallbackLabelEncoder()
    logger.info("Fallback attack detection model created")
def generate_sample_data():
    """Generate sample data if files don't exist"""
    np.random.seed(42)
    n_samples = 200
    
    data = {
        'sensor_id': range(1, n_samples + 1),
        'temp_C': np.random.normal(25, 5, n_samples),
        'hpa_div_4': np.random.normal(1000, 50, n_samples) / 4,
        'batterylevel': np.random.uniform(20, 100, n_samples),
        'sensor_cycle': np.random.randint(1, 1000, n_samples)
    }
    
    df = pd.DataFrame(data)
    
    # Create target variable (efficiency)
    efficiency = (
        df['batterylevel'] * 0.6 + 
        (100 - np.abs(df['temp_C'] - 25)) * 0.3 +
        np.random.normal(0, 5, n_samples)
    )
    efficiency = (efficiency - efficiency.min()) / (efficiency.max() - efficiency.min())
    
    # Train model
    X = df[['sensor_id', 'temp_C', 'hpa_div_4', 'batterylevel', 'sensor_cycle']]
    y = efficiency
    
    model = RandomForestRegressor(n_estimators=10, random_state=42)
    model.fit(X, y)
    
    # Save files
    df.to_csv('test_final.csv', index=False)
    joblib.dump(model, 'model.pkl')

def create_fallback_data():
    """Create fallback data if everything else fails"""
    global model, new_data
    
    # Create simple fallback data
    np.random.seed(42)
    n_samples = 50
    
    data = {
        'sensor_id': range(1, n_samples + 1),
        'temp_C': np.random.normal(25, 5, n_samples),
        'hpa_div_4': np.random.normal(250, 10, n_samples),
        'batterylevel': np.random.uniform(50, 100, n_samples),
        'sensor_cycle': np.random.randint(1, 500, n_samples)
    }
    
    new_data = pd.DataFrame(data)
    
    # Create a simple fallback model
    class FallbackModel:
        def predict(self, X):
            # Return efficiency based on battery level and temperature
            if isinstance(X, list) and len(X) > 0:
                sample = X[0]
                if len(sample) >= 4:
                    battery = sample[3] if len(sample) > 3 else 80
                    temp = sample[1] if len(sample) > 1 else 25
                    efficiency = (battery * 0.7 + (100 - abs(temp - 25)) * 0.3) / 100
                    return [max(0.3, min(0.95, efficiency))]
            return [0.8]  # Default efficiency
    
    model = FallbackModel()
    logger.info("Fallback data and model created")

class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

def compute_efficiency_and_cluster(random_indices, cluster_algorithm):
    """Compute efficiency and perform clustering"""
    global model, new_data
    
    if model is None or new_data is None or new_data.empty:
        logger.error("Model or data not available")
        return [], [], [], []
    
    id_no = []
    eff = []
    
    try:
        for index in random_indices:
            if index < len(new_data):
                row = new_data.iloc[index]
                sample = [[
                    row['sensor_id'] if 'sensor_id' in row else index,
                    row['temp_C'] if 'temp_C' in row else 25,
                    row['hpa_div_4'] if 'hpa_div_4' in row else 250,
                    row['batterylevel'] if 'batterylevel' in row else 80,
                    row['sensor_cycle'] if 'sensor_cycle' in row else 100
                ]]
                
                predicted_efficiency = model.predict(sample)[0]
                normalized_efficiency = max(0.3, min(0.95, predicted_efficiency))
                id_no.append(index)
                eff.append(normalized_efficiency * 100)
        
        if not id_no:
            logger.error("No valid data processed")
            return [], [], [], []
            
        # Perform clustering
        if cluster_algorithm == "KMeans":
            clustering_model = KMeans(n_clusters=min(5, len(id_no)), random_state=42)
            cluster_data = np.column_stack([id_no, eff])
            cluster_labels = clustering_model.fit_predict(cluster_data)
            cluster_centers = clustering_model.cluster_centers_
        else:
            clustering_model = AgglomerativeClustering(n_clusters=min(5, len(id_no)))
            cluster_data = np.column_stack([id_no, eff])
            cluster_labels = clustering_model.fit_predict(cluster_data)
            
            # Calculate cluster centers manually
            cluster_centers = []
            for k in range(min(5, len(set(cluster_labels)))):
                cluster_points = [(id_no[i], eff[i]) for i in range(len(id_no)) if cluster_labels[i] == k]
                if cluster_points:
                    avg_id_no = sum([point[0] for point in cluster_points]) / len(cluster_points)
                    avg_eff = sum([point[1] for point in cluster_points]) / len(cluster_points)
                    cluster_centers.append([avg_id_no, avg_eff])
                else:
                    cluster_centers.append([0, 0])
        
        return id_no, eff, cluster_labels.tolist(), cluster_centers
        
    except Exception as e:
        logger.error(f"Error in compute_efficiency_and_cluster: {e}")
        return [], [], [], []

def predict_demand(efficiency, battery_level, temperature):
    """Predict data transmission demand based on sensor parameters"""
    try:
        demand_score = (efficiency * 0.5 + battery_level * 0.3 + (100 - abs(temperature - 25)) * 0.2)
        if demand_score > 80:
            return "High", float(demand_score)
        elif demand_score > 60:
            return "Medium", float(demand_score)
        else:
            return "Low", float(demand_score)
    except:
        return "Medium", 70.0

def predict_attack(features):
    """Predict attack type based on sensor features"""
    global attack_model, scaler, label_encoder
    
    try:
        # Convert features to numpy array and scale
        features_array = np.array(features).reshape(1, -1)
        features_scaled = scaler.transform(features_array)
        
        # Predict
        prediction = attack_model.predict(features_scaled)
        predicted_label = label_encoder.inverse_transform(prediction)
        
        return predicted_label[0]
    except Exception as e:
        logger.error(f"Error in attack prediction: {e}")
        
        # Fallback rule-based prediction
        try:
            return fallback_attack_prediction(features)
        except:
            return f"Prediction error: {str(e)}"

def fallback_attack_prediction(features):
    """Fallback rule-based attack prediction"""
    # Unpack features (based on the order in your CSV)
    id_val, time_val, is_ch, dist_to_ch, adv_s, adv_r, join_s, join_r, sch_s, sch_r, \
    rank, data_s, data_r, data_sent_to_bs, dist_ch_to_bs, send_code, energy = features
    
    # Rule-based detection
    if data_s > 30 and data_r < 10 and is_ch == 1:
        return "Blackhole"
    elif data_s > 20 and data_r < 15 and rank > 10:
        return "Grayhole" 
    elif adv_s > 5 or join_s > 5:
        return "Flooding"
    elif sch_s > 3 and sch_r < 1:
        return "TDMA"
    elif sch_s > 4 and time_val < 30:
        return "Schedule"
    elif dist_to_ch > 100 and energy > 5:
        return "Suspicious"
    else:
        return "Normal"

@app.route('/')
def index():
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    if current_user.is_authenticated:
        return redirect(url_for('dashboard'))
        
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        user = User.query.filter_by(username=username).first()
        
        if user and check_password_hash(user.password_hash, password):
            login_user(user)
            return redirect(url_for('dashboard'))
        else:
            flash('Invalid username or password')
    
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if current_user.is_authenticated:
        return redirect(url_for('dashboard'))
        
    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']
        
        if User.query.filter_by(username=username).first():
            flash('Username already exists')
            return redirect(url_for('register'))
        
        if User.query.filter_by(email=email).first():
            flash('Email already exists')
            return redirect(url_for('register'))
        
        user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password)
        )
        db.session.add(user)
        db.session.commit()
        
        flash('Registration successful! Please login.')
        return redirect(url_for('login'))
    
    return render_template('register.html')

@app.route('/dashboard')
@login_required
def dashboard():
    total_sensors = len(new_data) if new_data is not None else 0
    
    # Check attack model status
    if attack_model is not None:
        if hasattr(attack_model, 'predict'):
            attack_model_status = "Loaded"
        else:
            attack_model_status = "Fallback"
    else:
        attack_model_status = "Not Available"
    
    return render_template('dashboard.html', 
                         total_sensors=total_sensors, 
                         attack_model_status=attack_model_status)

@app.route('/simulation')
@login_required
def simulation():
    return render_template('simulation.html')

@app.route('/analysis')
@login_required
def analysis():
    return render_template('analysis.html')

@app.route('/attack-detection')
@login_required
def attack_detection():
    return render_template('attack_detection.html')

@app.route('/api/cluster-data')
@login_required
def get_cluster_data():
    try:
        algorithm = request.args.get('algorithm', 'KMeans')
        path_algorithm = request.args.get('path_algorithm', 'TSP')
        
        if new_data is None or new_data.empty:
            return jsonify({'error': 'No data available'})
        
        # Sample random indices
        n_samples = min(25, len(new_data))
        sample_indices = np.random.choice(len(new_data), n_samples, replace=False).tolist()
        
        id_no, eff, cluster_labels, cluster_centers = compute_efficiency_and_cluster(sample_indices, algorithm)
        
        if not id_no:
            return jsonify({'error': 'Could not compute clustering'})
        
        # Create network graph
        G = nx.Graph()
        cluster_nodes = []
        
        for i, center in enumerate(cluster_centers):
            if len(center) >= 2:
                center_id, center_eff = center[0], center[1]
                # Predict demand for each cluster head
                demand_level, demand_score = predict_demand(center_eff, 80, 25)
                cluster_nodes.append({
                    'id': i,
                    'x': float(center_id),
                    'y': float(center_eff),
                    'efficiency': float(center_eff),
                    'demand': demand_level,
                    'demand_score': float(demand_score)
                })
                G.add_node(i, pos=(center_id, center_eff))
        
        # Add edges with weights
        for i in range(len(cluster_centers)):
            for j in range(i + 1, len(cluster_centers)):
                if len(cluster_centers[i]) >= 2 and len(cluster_centers[j]) >= 2:
                    dist = np.sqrt((cluster_centers[i][0] - cluster_centers[j][0])**2 + 
                                  (cluster_centers[i][1] - cluster_centers[j][1])**2)
                    G.add_edge(i, j, weight=dist)
        
        # Calculate shortest path
        path_edges = []
        total_distance = 0
        
        if len(cluster_centers) > 1:
            try:
                if path_algorithm == 'TSP' and len(cluster_centers) > 2:
                    tsp_path = nx.approximation.traveling_salesman_problem(G, cycle=True)
                    path_edges = [(tsp_path[i], tsp_path[i+1]) for i in range(len(tsp_path)-1)]
                    total_distance = sum(G[tsp_path[i]][tsp_path[i+1]]['weight'] for i in range(len(tsp_path)-1))
                else:
                    if len(cluster_centers) > 1:
                        shortest_path = nx.shortest_path(G, source=0, target=len(cluster_centers)-1, weight='weight')
                        path_edges = [(shortest_path[i], shortest_path[i+1]) for i in range(len(shortest_path)-1)]
                        total_distance = nx.shortest_path_length(G, source=0, target=len(cluster_centers)-1, weight='weight')
            except Exception as e:
                logger.warning(f"Path calculation warning: {e}")
                # Use a simple path as fallback
                if len(cluster_centers) > 1:
                    path_edges = [(i, i+1) for i in range(len(cluster_centers)-1)]
                    total_distance = sum(G[i][i+1]['weight'] for i in range(len(cluster_centers)-1))
        
        return jsonify({
            'nodes': cluster_nodes,
            'edges': [{'source': edge[0], 'target': edge[1]} for edge in path_edges],
            'total_distance': float(total_distance),
            'algorithm': algorithm,
            'path_algorithm': path_algorithm,
            'message': 'Simulation data generated successfully'
        })
    
    except Exception as e:
        logger.error(f"Error in get_cluster_data: {e}")
        return jsonify({'error': f'Internal server error: {str(e)}'})

@app.route('/api/sensor-data')
@login_required
def get_sensor_data():
    try:
        if new_data is not None and not new_data.empty:
            sample_data = new_data.sample(min(10, len(new_data))).to_dict('records')
            return jsonify(sample_data)
        else:
            return jsonify([])
    except Exception as e:
        logger.error(f"Error in get_sensor_data: {e}")
        return jsonify([])

@app.route('/api/predict-attack', methods=['POST'])
@login_required
def predict_attack_route():
    try:
        data = request.get_json()
        
        # Expected features based on your CSV
        features = [
            "id", "Time", "Is_CH", "Dist_To_CH", "ADV_S", "ADV_R",
            "JOIN_S", "JOIN_R", "SCH_S", "SCH_R", "Rank", "DATA_S",
            "DATA_R", "Data_Sent_To_BS", "dist_CH_To_BS", "send_code", "Expaned_Energy"
        ]
        
        # Extract features from request
        feature_values = []
        for feature in features:
            if feature in data:
                try:
                    feature_values.append(float(data[feature]))
                except ValueError:
                    return jsonify({'error': f'Invalid value for {feature}. Must be numeric.'})
            else:
                return jsonify({'error': f'Missing feature: {feature}'})
        
        # Predict attack type
        prediction = predict_attack(feature_values)
        
        return jsonify({
            'prediction': prediction,
            'features_used': features,
            'feature_values': feature_values
        })
        
    except Exception as e:
        logger.error(f"Error in attack prediction route: {e}")
        return jsonify({'error': f'Prediction failed: {str(e)}'})

@app.route('/api/sample-attack-data')
@login_required
def get_sample_attack_data():
    """Provide sample data for testing attack prediction"""
    sample_data = {
        "Normal": {
            "id": 101000,
            "Time": 50,
            "Is_CH": 1,
            "Dist_To_CH": 0,
            "ADV_S": 1,
            "ADV_R": 0,
            "JOIN_S": 0,
            "JOIN_R": 25,
            "SCH_S": 1,
            "SCH_R": 0,
            "Rank": 0,
            "DATA_S": 0,
            "DATA_R": 1200,
            "Data_Sent_To_BS": 48,
            "dist_CH_To_BS":6,
            "send_code": 0,
            "Expaned_Energy": 6
        },
        "Attack_Sample": {
            "id": 101001,
            "Time": 50,
            "Is_CH": 0,
            "Dist_To_CH": 3,
            "ADV_S": 0,
            "ADV_R": 4,
            "JOIN_S": 1,
            "JOIN_R": 0,
            "SCH_S": 0,
            "SCH_R": 1,
            "Rank": 2,
            "DATA_S": 38,
            "DATA_R": 0,
            "Data_Sent_To_BS": 0,
            "dist_CH_To_BS": 0,
            "send_code": 4,
            "Expaned_Energy": 6
        }
    }
    
    return jsonify(sample_data)

@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('login'))

# Initialize the application
with app.app_context():
    db.create_all()
    initialize_app()

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)