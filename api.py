import os
import sqlite3
import pickle
import numpy as np
import pandas as pd
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
import jwt
import datetime
import json
from functools import wraps

app = Flask(__name__)
CORS(app)  # Enable CORS for the frontend
bcrypt = Bcrypt(app)

# Secret key for JWT
app.config['SECRET_KEY'] = 'your-super-secret-key-change-in-prod'
DB_NAME = 'users.db'

# Initialize SQLite database
def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL
        )
    ''')
    try:
        c.execute('ALTER TABLE users ADD COLUMN age INTEGER')
    except sqlite3.OperationalError:
        pass
    try:
        c.execute('ALTER TABLE users ADD COLUMN gender TEXT')
    except sqlite3.OperationalError:
        pass
    try:
        c.execute('ALTER TABLE users ADD COLUMN fullname TEXT')
    except sqlite3.OperationalError:
        pass
    c.execute('''
        CREATE TABLE IF NOT EXISTS diagnostics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            prediction INTEGER NOT NULL,
            confidence REAL NOT NULL,
            input_data TEXT NOT NULL,
            FOREIGN KEY (username) REFERENCES users (username)
        )
    ''')
    conn.commit()
    conn.close()

init_db()

# Load assets globally
try:
    with open('ensemble_model_soft.pkl', 'rb') as f:
        model = pickle.load(f)
    with open('label_encoders.pkl', 'rb') as f:
        encoders = pickle.load(f)
    with open('feature_names.pkl', 'rb') as f:
        features = pickle.load(f)
except FileNotFoundError as e:
    print(f"Warning: Could not load model assets. Ensure .pk1 files are present. Error: {e}")
    model, encoders, features = None, None, None

# Token Verification Middleware
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        # Try to get token from headers
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            if auth_header.startswith('Bearer '):
                token = auth_header.split(" ")[1]
        
        if not token:
            return jsonify({'error': 'Token is missing!'}), 401
        
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])
            current_user = data['username']
        except Exception as e:
            return jsonify({'error': 'Token is invalid!', 'details': str(e)}), 401
            
        return f(current_user, *args, **kwargs)
    return decorated

@app.route('/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    age = data.get('age')
    gender = data.get('gender')
    fullname = data.get('fullname')
    
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
        
    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')
    
    try:
        conn = sqlite3.connect(DB_NAME)
        c = conn.cursor()
        c.execute('INSERT INTO users (username, password_hash, age, gender, fullname) VALUES (?, ?, ?, ?, ?)', (username, hashed_password, age, gender, fullname))
        conn.commit()
        conn.close()
        return jsonify({'message': 'User registered successfully'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Username already exists'}), 409
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400
        
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute('SELECT password_hash, age, gender, fullname FROM users WHERE username = ?', (username,))
    row = c.fetchone()
    conn.close()
    
    if row and bcrypt.check_password_hash(row[0], password):
        age = row[1] if row[1] is not None else 25
        gender = row[2] if row[2] is not None else 'f'
        fullname = row[3] if row[3] is not None else ''
        token = jwt.encode({
            'username': username,
            'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        }, app.config['SECRET_KEY'], algorithm="HS256")
        
        return jsonify({
            'token': token,
            'age': age,
            'gender': gender,
            'fullname': fullname
        })
    else:
        return jsonify({'error': 'Invalid username or password'}), 401

@app.route('/predict', methods=['POST'])
@token_required
def predict(current_user):
    if model is None:
        return jsonify({"error": "Model not loaded on the server."}), 500

    try:
        data = request.json
        
        # Calculate result score if not provided
        a_scores = [
            data.get('A1_Score', 0), data.get('A2_Score', 0), data.get('A3_Score', 0),
            data.get('A4_Score', 0), data.get('A5_Score', 0), data.get('A6_Score', 0),
            data.get('A7_Score', 0), data.get('A8_Score', 0), data.get('A9_Score', 0),
            data.get('A10_Score', 0)
        ]
        

        # Standardize categorical values to match cleaned training classes
        gender = data.get('gender', 'f')
        ethnicity = data.get('ethnicity', 'White-European')
        contry_of_res = data.get('contry_of_res', 'United States')
        relation = data.get('relation', 'Self')

        # Clean/Map inconsistencies
        if contry_of_res == "AmercanSamoa":
            contry_of_res = "American Samoa"
        elif contry_of_res == "Hong Kong":
            contry_of_res = "China"

        if ethnicity == "others":
            ethnicity = "Others"

        if relation == "Relative":
            relation = "Others"

        input_data = {
            'A1_Score': int(a_scores[0]), 'A2_Score': int(a_scores[1]), 'A3_Score': int(a_scores[2]),
            'A4_Score': int(a_scores[3]), 'A5_Score': int(a_scores[4]), 'A6_Score': int(a_scores[5]),
            'A7_Score': int(a_scores[6]), 'A8_Score': int(a_scores[7]), 'A9_Score': int(a_scores[8]),
            'A10_Score': int(a_scores[9]), 
            'age': float(data.get('age', 18)), 
            'gender': gender, 
            'ethnicity': ethnicity,
            'jaundice': data.get('jaundice', 'no'), 
            'austim': data.get('austim', 'no'), 
            'contry_of_res': contry_of_res,
            'used_app_before': data.get('used_app_before', 'no'), 
            'age_desc': data.get('age_desc', '18 and more'), 
            'relation': relation
        }


        # Convert to DataFrame
        input_df = pd.DataFrame([input_data])

        # Apply Label Encoders
        for col, le in encoders.items():
            if col in input_df.columns:
                try:
                    # Convert to string to match training time encoding
                    input_df[col] = le.transform(input_df[col].astype(str))
                except ValueError:
                    # Handle cases where input wasn't in training data
                    input_df[col] = 0 

        # Ensure column order matches training
        input_df = input_df[features]

        # Predict
        prediction = model.predict(input_df)[0]

        # predict_proba is not available on Hard VotingClassifier — use a safe fallback
        if hasattr(model, 'predict_proba'):
            try:
                probabilities = model.predict_proba(input_df)[0]
                confidence = float(probabilities[int(prediction)]) if len(probabilities) > 1 else 0.0
            except Exception:
                # If predict_proba fails for any reason, fall back gracefully
                probabilities = np.array([1.0, 0.0]) if int(prediction) == 0 else np.array([0.0, 1.0])
                confidence = 1.0
        else:
            # Hard VotingClassifier: no probability support — return binary confidence
            probabilities = np.array([1.0, 0.0]) if int(prediction) == 0 else np.array([0.0, 1.0])
            confidence = 1.0

        # Save to diagnostics table
        try:
            conn = sqlite3.connect(DB_NAME)
            c = conn.cursor()
            c.execute(
                'INSERT INTO diagnostics (username, prediction, confidence, input_data) VALUES (?, ?, ?, ?)',
                (current_user, int(prediction), float(confidence), json.dumps(input_data))
            )
            conn.commit()
            conn.close()
        except Exception as db_e:
            print(f"Error saving diagnostic: {db_e}")

        return jsonify({
            "prediction": int(prediction),
            "confidence": float(confidence),
            "probabilities": probabilities.tolist(),
            "status": "success"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route('/diagnostics', methods=['GET'])
@token_required
def get_diagnostics(current_user):
    try:
        conn = sqlite3.connect(DB_NAME)
        conn.row_factory = sqlite3.Row
        c = conn.cursor()
        c.execute('SELECT id, timestamp, prediction, confidence, input_data FROM diagnostics WHERE username = ? ORDER BY timestamp DESC', (current_user,))
        rows = c.fetchall()
        conn.close()
        
        diagnostics = []
        for row in rows:
            diagnostics.append({
                'id': row['id'],
                'timestamp': row['timestamp'],
                'prediction': row['prediction'],
                'confidence': row['confidence'],
                'input_data': json.loads(row['input_data'])
            })
            
        return jsonify(diagnostics)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/options', methods=['GET'])
def get_options():
    if encoders is None:
        return jsonify({"error": "Encoders not loaded"}), 500
        
    options = {}
    for col, le in encoders.items():
        options[col] = le.classes_.tolist()
        
    return jsonify(options)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
