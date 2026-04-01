import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.model_selection import train_test_split
import joblib

def create_sample_attack_data():
    """Create sample attack detection dataset"""
    np.random.seed(42)
    n_samples = 1000
    
    # Create sample data based on your CSV structure
    data = {
        'id': range(101000, 101000 + n_samples),
        'Time': np.random.uniform(0, 100, n_samples),
        'Is_CH': np.random.choice([0, 1], n_samples, p=[0.7, 0.3]),
        'Dist_To_CH': np.random.exponential(50, n_samples),
        'ADV_S': np.random.poisson(1, n_samples),
        'ADV_R': np.random.poisson(2, n_samples),
        'JOIN_S': np.random.poisson(1, n_samples),
        'JOIN_R': np.random.poisson(2, n_samples),
        'SCH_S': np.random.poisson(1, n_samples),
        'SCH_R': np.random.poisson(2, n_samples),
        'Rank': np.random.randint(0, 20, n_samples),
        'DATA_S': np.random.poisson(20, n_samples),
        'DATA_R': np.random.poisson(100, n_samples),
        'Data_Sent_To_BS': np.random.poisson(50, n_samples),
        'dist_CH_To_BS': np.random.exponential(100, n_samples),
        'send_code': np.random.randint(0, 5, n_samples),
        'Expaned_Energy': np.random.exponential(1, n_samples)
    }
    
    df = pd.DataFrame(data)
    
    # Create target variable (attack types)
    # Based on patterns that might indicate attacks
    conditions = [
        # Normal traffic (70%)
        (df['DATA_R'] > 50) & (df['Expaned_Energy'] < 2) & (df['ADV_S'] < 3),
        # Blackhole attack - high data sent but low received
        (df['DATA_S'] > 30) & (df['DATA_R'] < 10) & (df['Is_CH'] == 1),
        # Grayhole attack - selective dropping
        (df['DATA_S'] > 20) & (df['DATA_R'] < 15) & (df['Rank'] > 10),
        # Flooding attack - high advertisement rates
        (df['ADV_S'] > 5) | (df['JOIN_S'] > 5),
        # TDMA attack - unusual scheduling patterns
        (df['SCH_S'] > 3) & (df['SCH_R'] < 1),
        # Schedule attack
        (df['SCH_S'] > 4) & (df['Time'] < 30)
    ]
    
    choices = ['Normal', 'Blackhole', 'Grayhole', 'Flooding', 'TDMA', 'Schedule']
    
    df['Attack_type'] = np.select(conditions, choices, default='Normal')
    
    # Add some randomness
    random_mask = np.random.random(n_samples) < 0.1
    df.loc[random_mask, 'Attack_type'] = np.random.choice(choices, random_mask.sum())
    
    return df

def train_attack_model():
    """Train and save the attack detection model"""
    print("Creating sample attack detection dataset...")
    df = create_sample_attack_data()
    
    print("Dataset created with distribution:")
    print(df['Attack_type'].value_counts())
    
    # Prepare features and target
    feature_columns = [
        'id', 'Time', 'Is_CH', 'Dist_To_CH', 'ADV_S', 'ADV_R',
        'JOIN_S', 'JOIN_R', 'SCH_S', 'SCH_R', 'Rank', 'DATA_S',
        'DATA_R', 'Data_Sent_To_BS', 'dist_CH_To_BS', 'send_code', 'Expaned_Energy'
    ]
    
    X = df[feature_columns]
    y = df['Attack_type']
    
    # Split the data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # Scale features
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    # Encode labels
    label_encoder = LabelEncoder()
    y_train_encoded = label_encoder.fit_transform(y_train)
    y_test_encoded = label_encoder.transform(y_test)
    
    # Train model
    print("Training Random Forest classifier...")
    model = RandomForestClassifier(n_estimators=100, random_state=42, max_depth=10)
    model.fit(X_train_scaled, y_train_encoded)
    
    # Evaluate model
    train_score = model.score(X_train_scaled, y_train_encoded)
    test_score = model.score(X_test_scaled, y_test_encoded)
    
    print(f"Training Accuracy: {train_score:.4f}")
    print(f"Test Accuracy: {test_score:.4f}")
    
    # Save model and preprocessors
    joblib.dump(model, 'attack_model.pkl')
    joblib.dump(scaler, 'scaler.pkl')
    joblib.dump(label_encoder, 'label_encoder.pkl')
    
    print("Model and preprocessors saved successfully!")
    print("Files created: attack_model.pkl, scaler.pkl, label_encoder.pkl")
    
    # Show feature importance
    feature_importance = pd.DataFrame({
        'feature': feature_columns,
        'importance': model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print("\nTop 10 Most Important Features:")
    print(feature_importance.head(10))

if __name__ == "__main__":
    train_attack_model()