import pickle
import pandas as pd

# =============================================
# LOAD ENSEMBLE MODEL
# =============================================
ensemble = pickle.load(open('ensemble_model_soft.pkl', 'rb'))
encoders = pickle.load(open('label_encoders.pkl', 'rb'))
feature_names = pickle.load(open('feature_names.pkl', 'rb'))

# =============================================
# NEW USER INPUT
# =============================================
new_person = {
    'A1_Score': 1, 'A2_Score': 0, 'A3_Score': 1, 'A4_Score': 1, 'A5_Score': 1,
    'A6_Score': 0, 'A7_Score': 1, 'A8_Score': 1, 'A9_Score': 1, 'A10_Score': 1,
    'age': 28,
    'gender': 'm',
    'ethnicity': 'White-European',
    'jaundice': 'no',
    'austim': 'yes',
    'contry_of_res': 'United States',
    'used_app_before': 'no',
    'age_desc': '18 and more',
    'relation': 'Self'
}

# =============================================
# PREPARE DATA
# =============================================
df = pd.DataFrame([new_person])

# Compute 'result' if not present (sum of A1 to A10 scores)
if 'result' not in df.columns:
    aq_cols = [f'A{i}_Score' for i in range(1, 11)]
    df['result'] = df[aq_cols].sum(axis=1)


for col, encoder in encoders.items():
    if col in df.columns:
        try:
            df[col] = encoder.transform(df[col].astype(str))
        except:
            df[col] = 0

df = df[feature_names]

# =============================================
# GET ENSEMBLE PREDICTION
# =============================================
prediction = ensemble.predict(df)[0]
probabilities = ensemble.predict_proba(df)[0]

print("="*60)
print("ENSEMBLE PREDICTION RESULT")
print("="*60)
if prediction == 1:
    print("POSITIVE for ASD")
    print(f"Confidence: {probabilities[1]*100:.1f}%")
else:
    print("NEGATIVE for ASD")
    print(f"Confidence: {probabilities[0]*100:.1f}%")
print("="*60)

# =============================================
# SHOW HOW EACH MODEL VOTED (BONUS)
# =============================================
print("\nIndividual Model Votes:")
for name, estimator in ensemble.named_estimators_.items():
    vote = estimator.predict(df)[0]
    prob = estimator.predict_proba(df)[0]
    print(f"  {name:>5}: {'ASD' if vote == 1 else 'No ASD'} (prob: {prob[vote]:.3f})")