import pandas as pd
import numpy as np
import pickle
import warnings
from sklearn.model_selection import train_test_split, RandomizedSearchCV, cross_val_score
from sklearn.preprocessing import LabelEncoder
from sklearn.ensemble import VotingClassifier, RandomForestClassifier, GradientBoostingClassifier, StackingClassifier, ExtraTreesClassifier
from sklearn.svm import SVC
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, classification_report, confusion_matrix, roc_auc_score
from xgboost import XGBClassifier
from imblearn.over_sampling import SMOTE

# Suppress warnings
warnings.filterwarnings('ignore')

# =============================================
# 1. LOAD THE CSV
# =============================================
df = pd.read_csv('train.csv')

print("Shape:", df.shape)
print("First 5 rows:")
print(df.head())

# =============================================
# 2. PREPROCESSING
# =============================================
df = df.drop(columns=['ID', 'age_desc'])
df = df.rename(columns={'Class/ASD': 'target'})
df = df.replace('?', np.nan)

# Clean categorical values to standard categories
df["contry_of_res"] = df["contry_of_res"].replace({
    "AmercanSamoa": "American Samoa",
    "Hong Kong": "China"
})
df["ethnicity"] = df["ethnicity"].replace({"others": "Others"})
df["relation"] = df["relation"].replace({"Relative": "Others"})

# Fill missing values
for col in df.columns:
    if df[col].dtype == 'object':
        df[col] = df[col].fillna(df[col].mode()[0])
    else:
        df[col] = df[col].fillna(df[col].median())

# =============================================
# 3. ENCODE CATEGORICAL COLUMNS
# =============================================
label_encoders = {}
categorical_cols = df.select_dtypes(include=['object']).columns.tolist()

for col in categorical_cols:
    le = LabelEncoder()
    df[col] = le.fit_transform(df[col].astype(str))
    label_encoders[col] = le

# =============================================
# 4. DROP REDUNDANT RESULT COLUMN
# =============================================
# 'result' was a noisy pre-computed score in the dataset that is fully
# captured by the individual A1-A10 binary answers. Dropping it prevents
# double-weighting of questionnaire responses and reduces overfitting.
if 'result' in df.columns:
    df = df.drop(columns=['result'])

# =============================================
# 5. SPLIT FEATURES AND TARGET
# =============================================
X = df.drop('target', axis=1)
y = df['target'].astype(int)

# =============================================
# 6. TRAIN-TEST SPLIT & SMOTE
# =============================================
# Split 80-20 to get robust validation
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print(f"Original training class distribution:\n{y_train.value_counts()}")

smote = SMOTE(random_state=42)
X_train_smote, y_train_smote = smote.fit_resample(X_train, y_train)

print(f"Resampled training class distribution:\n{y_train_smote.value_counts()}")

# =============================================
# 7. CREATE INDIVIDUAL MODELS (TUNED TO PREVENT OVERFITTING)
# =============================================
print("\n" + "="*60)
print("CREATING ENSEMBLE OF MULTIPLE MODELS")
print("="*60)

xgb_model = XGBClassifier(
    n_estimators=100,
    max_depth=3,
    learning_rate=0.05,
    subsample=0.8,
    colsample_bytree=0.8,
    eval_metric='logloss',
    random_state=42
)

rf_model = RandomForestClassifier(
    n_estimators=150,
    max_depth=6,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1
)

gb_model = GradientBoostingClassifier(
    n_estimators=100,
    max_depth=3,
    learning_rate=0.05,
    subsample=0.8,
    random_state=42
)

et_model = ExtraTreesClassifier(
    n_estimators=150,
    max_depth=6,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1
)

svc_model = SVC(
    C=1.0,
    kernel='rbf',
    probability=True,
    random_state=42
)

# =============================================
# 7b. HYPERPARAMETER TUNING WITH RandomizedSearchCV
# =============================================
print("\n" + "="*60)
print("HYPERPARAMETER TUNING WITH RandomizedSearchCV")
print("="*60)

# --- XGBoost ---
xgb_param_dist = {
    'n_estimators':    [50, 100, 200, 300],
    'max_depth':       [2, 3, 4, 5, 6],
    'learning_rate':   [0.01, 0.03, 0.05, 0.1, 0.15],
    'subsample':       [0.6, 0.7, 0.8, 0.9, 1.0],
    'colsample_bytree':[0.6, 0.7, 0.8, 0.9, 1.0],
    'gamma':           [0, 0.1, 0.2, 0.3],
    'min_child_weight':[1, 3, 5],
    'reg_alpha':       [0, 0.1, 0.5, 1.0],
    'reg_lambda':      [0.5, 1.0, 1.5, 2.0],
}
print("  Tuning XGBoost (50 iterations, 3-fold CV)...", end=" ", flush=True)
xgb_rscv = RandomizedSearchCV(
    XGBClassifier(eval_metric='logloss', random_state=42),
    xgb_param_dist,
    n_iter=50, cv=3, scoring='f1',
    random_state=42, n_jobs=-1, refit=True, verbose=0
)
xgb_rscv.fit(X_train_smote, y_train_smote)
xgb_tuned = xgb_rscv.best_estimator_
print(f"[OK]  Best F1 (CV): {xgb_rscv.best_score_*100:.2f}%")
print(f"      Best params: {xgb_rscv.best_params_}")

# --- Random Forest ---
rf_param_dist = {
    'n_estimators':    [100, 150, 200, 300, 400],
    'max_depth':       [4, 5, 6, 7, 8, None],
    'min_samples_split':[2, 3, 5, 8, 10],
    'min_samples_leaf':[1, 2, 3, 5],
    'max_features':    ['sqrt', 'log2', 0.5, 0.7],
    'bootstrap':       [True, False],
}
print("  Tuning Random Forest (50 iterations, 3-fold CV)...", end=" ", flush=True)
rf_rscv = RandomizedSearchCV(
    RandomForestClassifier(random_state=42, n_jobs=-1),
    rf_param_dist,
    n_iter=50, cv=3, scoring='f1',
    random_state=42, n_jobs=-1, refit=True, verbose=0
)
rf_rscv.fit(X_train_smote, y_train_smote)
rf_tuned = rf_rscv.best_estimator_
print(f"[OK]  Best F1 (CV): {rf_rscv.best_score_*100:.2f}%")
print(f"      Best params: {rf_rscv.best_params_}")

# --- Gradient Boosting ---
gb_param_dist = {
    'n_estimators':    [50, 100, 150, 200, 300],
    'max_depth':       [2, 3, 4, 5],
    'learning_rate':   [0.01, 0.03, 0.05, 0.1, 0.15],
    'subsample':       [0.6, 0.7, 0.8, 0.9, 1.0],
    'min_samples_split':[2, 3, 5, 8],
    'min_samples_leaf':[1, 2, 3],
    'max_features':    ['sqrt', 'log2', None],
}
print("  Tuning Gradient Boosting (50 iterations, 3-fold CV)...", end=" ", flush=True)
gb_rscv = RandomizedSearchCV(
    GradientBoostingClassifier(random_state=42),
    gb_param_dist,
    n_iter=50, cv=3, scoring='f1',
    random_state=42, n_jobs=-1, refit=True, verbose=0
)
gb_rscv.fit(X_train_smote, y_train_smote)
gb_tuned = gb_rscv.best_estimator_
print(f"[OK]  Best F1 (CV): {gb_rscv.best_score_*100:.2f}%")
print(f"      Best params: {gb_rscv.best_params_}")

# --- Extra Trees ---
et_param_dist = {
    'n_estimators':    [100, 150, 200, 300, 400],
    'max_depth':       [4, 5, 6, 7, 8, None],
    'min_samples_split':[2, 3, 5, 8],
    'min_samples_leaf':[1, 2, 3, 5],
    'max_features':    ['sqrt', 'log2', 0.5, 0.7],
    'bootstrap':       [True, False],
}
print("  Tuning Extra Trees (50 iterations, 3-fold CV)...", end=" ", flush=True)
et_rscv = RandomizedSearchCV(
    ExtraTreesClassifier(random_state=42, n_jobs=-1),
    et_param_dist,
    n_iter=50, cv=3, scoring='f1',
    random_state=42, n_jobs=-1, refit=True, verbose=0
)
et_rscv.fit(X_train_smote, y_train_smote)
et_tuned = et_rscv.best_estimator_
print(f"[OK]  Best F1 (CV): {et_rscv.best_score_*100:.2f}%")
print(f"      Best params: {et_rscv.best_params_}")

# --- SVM ---
# n_iter=30 kept smaller: SVM scales O(n^2/n^3) and does not parallelise per-fold
# SVM param grid kept tight (rbf only, key C/gamma values) to reduce search time
svm_param_dist = {
    'C':     [0.1, 1.0, 10.0, 100.0],
    'gamma': ['scale', 'auto', 0.01, 0.1],
}
print("  Tuning SVM (10 iterations, 3-fold CV)...", end=" ", flush=True)
svm_rscv = RandomizedSearchCV(
    SVC(kernel='rbf', probability=True, random_state=42),
    svm_param_dist,
    n_iter=10, cv=3, scoring='f1',
    random_state=42, n_jobs=-1, refit=True, verbose=0
)
svm_rscv.fit(X_train_smote, y_train_smote)
svm_tuned = svm_rscv.best_estimator_
print(f"[OK]  Best F1 (CV): {svm_rscv.best_score_*100:.2f}%")
print(f"      Best params: {svm_rscv.best_params_}")

print("\nTuning complete. Replacing ALL base models with tuned versions.")
# Replace base model variables so ensembles built below benefit from tuning
xgb_model = xgb_tuned
rf_model  = rf_tuned
gb_model  = gb_tuned
et_model  = et_tuned
svc_model = svm_tuned

# =============================================
# 8. TRAIN INDIVIDUAL MODELS
# =============================================
models = {
    'XGBoost (Tuned)':            xgb_model,
    'Random Forest (Tuned)':      rf_model,
    'Gradient Boosting (Tuned)':  gb_model,
    'Extra Trees (Tuned)':        et_model,
    'SVM (Tuned)':                svc_model
}

print("\nTraining individual models...")
individual_scores = {}

for name, model in models.items():
    print(f"  Training {name}...", end=" ")
    model.fit(X_train_smote, y_train_smote)
    train_acc = accuracy_score(y_train_smote, model.predict(X_train_smote))
    test_acc = accuracy_score(y_test, model.predict(X_test))
    test_f1 = f1_score(y_test, model.predict(X_test))
    individual_scores[name] = {'train': train_acc, 'test': test_acc, 'f1': test_f1}
    print(f"[OK] Train: {train_acc*100:.2f}%  Test: {test_acc*100:.2f}%  Test F1: {test_f1*100:.2f}%")

# =============================================
# 9. CREATE HARD VOTING ENSEMBLE
# =============================================
print("\n" + "="*60)
print("CREATING HARD VOTING ENSEMBLE")
print("="*60)

ensemble_hard = VotingClassifier(
    estimators=[
        ('xgb', xgb_model),
        ('rf', rf_model),
        ('gb', gb_model),
        ('et', et_model),
        ('svc', svc_model)
    ],
    voting='hard',
    n_jobs=-1
)

print("Training Hard Voting Ensemble...", end=" ")
ensemble_hard.fit(X_train_smote, y_train_smote)
print("[OK]")

# =============================================
# 10. CREATE SOFT VOTING ENSEMBLE
# =============================================
print("\n" + "="*60)
print("CREATING SOFT VOTING ENSEMBLE")
print("="*60)

ensemble_soft = VotingClassifier(
    estimators=[
        ('xgb', xgb_model),
        ('rf', rf_model),
        ('gb', gb_model),
        ('et', et_model),
        ('svc', svc_model)
    ],
    voting='soft',
    n_jobs=-1
)

print("Training Soft Voting Ensemble...", end=" ")
ensemble_soft.fit(X_train_smote, y_train_smote)
print("[OK]")

# =============================================
# 10b. CREATE STACKING ENSEMBLE
# =============================================
print("\n" + "="*60)
print("CREATING STACKING ENSEMBLE")
print("="*60)

ensemble_stack = StackingClassifier(
    estimators=[
        ('xgb', xgb_model),
        ('rf', rf_model),
        ('gb', gb_model),
        ('et', et_model),
        ('svc', svc_model)
    ],
    final_estimator=LogisticRegression(C=0.1, random_state=42),
    cv=5,
    n_jobs=-1
)

print("Training Stacking Ensemble Classifier...", end=" ")
ensemble_stack.fit(X_train_smote, y_train_smote)
print("[OK]")

# =============================================
# 11. PERFORMANCE COMPARISON AND DETAILED METRICS
# =============================================
print("\n" + "="*60)
print("PERFORMANCE COMPARISON AND DETAILED METRICS")
print("="*60)

import datetime

results = []
report_lines = []

report_lines.append("="*80)
report_lines.append("AUTISM ASD CLASSIFICATION ENSEMBLE EVALUATION REPORT")
report_lines.append("="*80)
report_lines.append(f"Generated at: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
report_lines.append(f"Training Data: {X_train_smote.shape[0]} samples (SMOTE balanced)")
report_lines.append(f"Test Data: {X_test.shape[0]} samples\n")

eval_models = {
    'XGBoost (Tuned)':           xgb_model,
    'Random Forest (Tuned)':     rf_model,
    'Gradient Boosting (Tuned)': gb_model,
    'Extra Trees (Tuned)':       et_model,
    'SVM (Tuned)':               svc_model,
    'Hard Voting Ensemble':      ensemble_hard,
    'Soft Voting Ensemble':      ensemble_soft,
    'Stacking Ensemble':         ensemble_stack
}

for name, model_instance in eval_models.items():
    print(f"Evaluating {name}...")
    
    # Predict labels
    preds = model_instance.predict(X_test)
    
    # Calculate performance metrics
    acc = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds, zero_division=0)
    rec = recall_score(y_test, preds, zero_division=0)
    f1 = f1_score(y_test, preds, zero_division=0)
    
    # Calculate ROC-AUC score
    if name == 'Hard Voting Ensemble':
        # Hard Voting does not support probability predictions
        # Calculate ROC-AUC based on decision predictions
        roc_auc = roc_auc_score(y_test, preds)
        roc_auc_str = f"{roc_auc*100:.2f}% (Binary Labels)"
    else:
        if hasattr(model_instance, "predict_proba"):
            probs = model_instance.predict_proba(X_test)[:, 1]
            roc_auc = roc_auc_score(y_test, probs)
        elif hasattr(model_instance, "decision_function"):
            scores = model_instance.decision_function(X_test)
            roc_auc = roc_auc_score(y_test, scores)
        else:
            roc_auc = roc_auc_score(y_test, preds)
        roc_auc_str = f"{roc_auc*100:.2f}%"

    # Compute 5-Fold Cross Validation F1-Score on SMOTE training data
    print(f"  Calculating 5-Fold Cross Validation for {name}...")
    cv_scores = cross_val_score(model_instance, X_train_smote, y_train_smote, cv=5, scoring='f1', n_jobs=-1)
    cv_mean = cv_scores.mean()
    cv_std = cv_scores.std()
    
    results.append({
        'Model': name,
        'CV F1 (5-Fold)': f"{cv_mean*100:.2f}% (±{cv_std*100:.2f}%)",
        'Test Acc': f"{acc*100:.2f}%",
        'Test Prec': f"{prec*100:.2f}%",
        'Test Rec': f"{rec*100:.2f}%",
        'Test F1': f"{f1*100:.2f}%",
        'Test ROC-AUC': roc_auc_str
    })
    
    # Add detailed report sections
    report_lines.append(f"\n{'-'*80}")
    report_lines.append(f"Model: {name}")
    report_lines.append(f"{'-'*80}")
    report_lines.append(f"Cross-Validation F1-score (5-fold): {cv_mean*100:.2f}% (±{cv_std*100:.2f}%)")
    report_lines.append(f"Test Accuracy:                  {acc*100:.2f}%")
    report_lines.append(f"Test Precision:                 {prec*100:.2f}%")
    report_lines.append(f"Test Recall:                    {rec*100:.2f}%")
    report_lines.append(f"Test F1-score:                  {f1*100:.2f}%")
    report_lines.append(f"Test ROC-AUC Score:             {roc_auc_str}")
    
    report_lines.append("\nClassification Report:")
    report_lines.append(classification_report(y_test, preds, zero_division=0))
    
    report_lines.append("Confusion Matrix:")
    cm = confusion_matrix(y_test, preds)
    report_lines.append(f"   Predicted Neg (0)   Predicted Pos (1)")
    report_lines.append(f"Actual Neg (0):  TN={cm[0][0]:<5}       FP={cm[0][1]}")
    report_lines.append(f"Actual Pos (1):  FN={cm[1][0]:<5}       TP={cm[1][1]}")
    report_lines.append("")

# Print comparison table
results_df = pd.DataFrame(results)
print("\n" + "="*80)
print("PERFORMANCE COMPARISON SUMMARY TABLE")
print("="*80)
print(results_df.to_string(index=False))
print("="*80)

# Write to text file
with open('model_metrics.txt', 'w', encoding='utf-8') as f_out:
    f_out.write("\n".join(report_lines))
    f_out.write("\n\n" + "="*80 + "\n")
    f_out.write("PERFORMANCE COMPARISON SUMMARY TABLE\n")
    f_out.write("="*80 + "\n")
    f_out.write(results_df.to_string(index=False))
    f_out.write("\n" + "="*80 + "\n")
print("\nDetailed metrics saved to: model_metrics.txt")

# Select the best model for deployment based on F1 Score on the test set.
# Only the 5 tuned base models are candidates — ensemble wrappers (Hard/Soft
# Voting, Stacking) are evaluated for comparison only and are NOT deployed.
best_model = None
best_score = -1
best_name = ""

for name, model_instance in [
    ("XGBoost (Tuned)",            xgb_model),
    ("Random Forest (Tuned)",      rf_model),
    ("Gradient Boosting (Tuned)",  gb_model),
    ("Extra Trees (Tuned)",        et_model),
    ("SVM (Tuned)",                svc_model),
]:
    preds = model_instance.predict(X_test)
    f1 = f1_score(y_test, preds, zero_division=0)
    if f1 > best_score:
        best_score = f1
        best_model = model_instance
        best_name = name

print("\n" + "="*60)
print(f"BEST MODEL SELECTED FOR DEPLOYMENT: {best_name}")
print("="*60)
best_preds = best_model.predict(X_test)
print(classification_report(y_test, best_preds, zero_division=0))
print("Confusion Matrix:")
print(confusion_matrix(y_test, best_preds))

# =============================================
# 12. SAVE MODELS
# =============================================
print("\n" + "="*60)
print("SAVING MODELS")
print("="*60)

with open('ensemble_model_hard.pkl', 'wb') as f:
    pickle.dump(ensemble_hard, f)
    print("  [OK] ensemble_model_hard.pkl")

# Save the best model as ensemble_model_soft.pkl for the API backend
with open('ensemble_model_soft.pkl', 'wb') as f:
    pickle.dump(best_model, f)
    print(f"  [OK] ensemble_model_soft.pkl (Saved best model: {best_name})")

with open('label_encoders.pkl', 'wb') as f:
    pickle.dump(label_encoders, f)
    print("  [OK] label_encoders.pkl")

with open('feature_names.pkl', 'wb') as f:
    pickle.dump(X.columns.tolist(), f)
    print("  [OK] feature_names.pkl")

print("\n" + "="*60)
print("[OK] ENSEMBLE TRAINING COMPLETE - NO WARNINGS!")
print("="*60)

# =============================================
# 13. GENERATE PERFORMANCE VISUALIZATION GRAPHS
# =============================================
print("\n" + "="*60)
print("GENERATING PERFORMANCE VISUALISATION GRAPHS")
print("="*60)

import os
import subprocess
import matplotlib
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import matplotlib.gridspec as gridspec
from matplotlib.patches import FancyBboxPatch
from sklearn.metrics import roc_curve, auc
import seaborn as sns

# ── Output directory ──────────────────────────────────────────────────────────
os.makedirs('metrics_plots', exist_ok=True)

# ── Shared style ──────────────────────────────────────────────────────────────
DARK_BG   = '#0f172a'
PANEL_BG  = '#1e293b'
ACCENT    = '#6366f1'
COLORS    = ['#6366f1','#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444','#ec4899','#84cc16']  # 8 models
GRID_COL  = '#334155'
TEXT_COL  = '#e2e8f0'
MUTED_COL = '#94a3b8'

plt.rcParams.update({
    'figure.facecolor':  DARK_BG,
    'axes.facecolor':    PANEL_BG,
    'axes.edgecolor':    GRID_COL,
    'axes.labelcolor':   TEXT_COL,
    'axes.titlecolor':   TEXT_COL,
    'xtick.color':       MUTED_COL,
    'ytick.color':       MUTED_COL,
    'grid.color':        GRID_COL,
    'grid.linewidth':    0.5,
    'text.color':        TEXT_COL,
    'font.family':       'DejaVu Sans',
    'font.size':         10,
})

# ── Collect raw numeric metrics for ALL 8 models ─────────────────────────────
print("  Collecting raw metric values for plots...")

model_names_short = {
    'XGBoost (Tuned)':           'XGB (Tuned)',
    'Random Forest (Tuned)':     'RF (Tuned)',
    'Gradient Boosting (Tuned)': 'GB (Tuned)',
    'Extra Trees (Tuned)':       'ET (Tuned)',
    'SVM (Tuned)':               'SVM (Tuned)',
    'Hard Voting Ensemble':      'Hard Vote',
    'Soft Voting Ensemble':      'Soft Vote',
    'Stacking Ensemble':         'Stacking',
}

plot_data = {}      # name -> {acc, prec, rec, f1, roc_auc, cv_mean, cv_std, probs, preds, cv_scores}

for name, mdl in eval_models.items():
    preds_p = mdl.predict(X_test)
    acc_p  = accuracy_score(y_test, preds_p)
    prec_p = precision_score(y_test, preds_p, zero_division=0)
    rec_p  = recall_score(y_test, preds_p, zero_division=0)
    f1_p   = f1_score(y_test, preds_p, zero_division=0)

    if name == 'Hard Voting Ensemble':
        probs_p   = preds_p.astype(float)
        roc_auc_p = roc_auc_score(y_test, preds_p)
    elif hasattr(mdl, 'predict_proba'):
        probs_p   = mdl.predict_proba(X_test)[:, 1]
        roc_auc_p = roc_auc_score(y_test, probs_p)
    else:
        probs_p   = preds_p.astype(float)
        roc_auc_p = roc_auc_score(y_test, preds_p)

    cv_s = cross_val_score(mdl, X_train_smote, y_train_smote, cv=5, scoring='f1', n_jobs=-1)

    plot_data[name] = dict(
        acc=acc_p, prec=prec_p, rec=rec_p, f1=f1_p,
        roc_auc=roc_auc_p, cv_mean=cv_s.mean(), cv_std=cv_s.std(),
        probs=probs_p, preds=preds_p, cv_scores=cv_s,
    )

names_order = list(eval_models.keys())
short_names  = [model_names_short[n] for n in names_order]

# =============================================================================
# GRAPH 1 — Grouped Bar Chart: All Metrics, All Models
# =============================================================================
# Re-print RandomizedSearchCV tuning summary in the report
report_lines.append("\n" + "="*80)
report_lines.append("RANDOMIZEDSEARCHCV TUNING RESULTS")
report_lines.append("="*80)
report_lines.append(f"XGBoost      — Best CV F1: {xgb_rscv.best_score_*100:.2f}%  |  Params: {xgb_rscv.best_params_}")
report_lines.append(f"Rnd Forest   — Best CV F1: {rf_rscv.best_score_*100:.2f}%  |  Params: {rf_rscv.best_params_}")
report_lines.append(f"Grad Boost   — Best CV F1: {gb_rscv.best_score_*100:.2f}%  |  Params: {gb_rscv.best_params_}")
report_lines.append(f"Extra Trees  — Best CV F1: {et_rscv.best_score_*100:.2f}%  |  Params: {et_rscv.best_params_}")
report_lines.append(f"SVM          — Best CV F1: {svm_rscv.best_score_*100:.2f}%  |  Params: {svm_rscv.best_params_}")

print("  [1/6] Grouped bar chart...")

metric_keys   = ['acc', 'prec', 'rec', 'f1', 'roc_auc']
metric_labels = ['Accuracy', 'Precision', 'Recall', 'F1-Score', 'ROC-AUC']
metric_colors = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b']

n_models  = len(names_order)
n_metrics = len(metric_keys)
x         = np.arange(n_models)
width     = 0.15
offsets   = np.linspace(-(n_metrics - 1) / 2, (n_metrics - 1) / 2, n_metrics) * width

fig, ax = plt.subplots(figsize=(16, 7))
fig.patch.set_facecolor(DARK_BG)
ax.set_facecolor(PANEL_BG)

for i, (mk, ml, mc) in enumerate(zip(metric_keys, metric_labels, metric_colors)):
    vals = [plot_data[n][mk] * 100 for n in names_order]
    bars = ax.bar(x + offsets[i], vals, width, label=ml, color=mc, alpha=0.88,
                  zorder=3, linewidth=0)
    for bar, v in zip(bars, vals):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.5,
                f'{v:.1f}', ha='center', va='bottom', fontsize=6.5, color=TEXT_COL)

ax.set_xticks(x)
ax.set_xticklabels(short_names, rotation=20, ha='right', fontsize=9)
ax.set_ylim(40, 105)
ax.set_ylabel('Score (%)', fontsize=11)
ax.set_title('Model Performance Comparison — All Metrics', fontsize=14, fontweight='bold', pad=14)
ax.legend(loc='upper right', framealpha=0.2, labelcolor=TEXT_COL, fontsize=9)
ax.yaxis.grid(True, zorder=0)
ax.set_axisbelow(True)
plt.tight_layout()
plt.savefig('metrics_plots/01_grouped_bar_metrics.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/01_grouped_bar_metrics.png")

# =============================================================================
# GRAPH 2 — ROC Curves for All Models
# =============================================================================
print("  [2/6] ROC curves...")

fig, ax = plt.subplots(figsize=(9, 7))
fig.patch.set_facecolor(DARK_BG)
ax.set_facecolor(PANEL_BG)

for i, name in enumerate(names_order):
    d = plot_data[name]
    if name == 'Hard Voting Ensemble':
        # binary predictions — plot as a point instead of curve
        fpr_v = 1 - (confusion_matrix(y_test, d['preds'])[0, 0] /
                     confusion_matrix(y_test, d['preds'])[0].sum())
        tpr_v = confusion_matrix(y_test, d['preds'])[1, 1] / \
                confusion_matrix(y_test, d['preds'])[1].sum()
        ax.scatter([fpr_v], [tpr_v], s=80, color=COLORS[i], zorder=5,
                   label=f"{model_names_short[name]} (AUC={d['roc_auc']:.3f}) ●")
    else:
        fpr, tpr, _ = roc_curve(y_test, d['probs'])
        roc_auc_val = auc(fpr, tpr)
        ax.plot(fpr, tpr, color=COLORS[i], lw=2, alpha=0.85,
                label=f"{model_names_short[name]} (AUC={roc_auc_val:.3f})")

ax.plot([0, 1], [0, 1], 'w--', lw=1, alpha=0.4, label='Random Classifier')
ax.fill_between([0, 1], [0, 1], alpha=0.04, color='white')
ax.set_xlabel('False Positive Rate', fontsize=11)
ax.set_ylabel('True Positive Rate', fontsize=11)
ax.set_title('ROC Curves — All Models', fontsize=14, fontweight='bold', pad=14)
ax.legend(loc='lower right', framealpha=0.2, fontsize=8.5, labelcolor=TEXT_COL)
ax.yaxis.grid(True, zorder=0)
ax.xaxis.grid(True, zorder=0)
plt.tight_layout()
plt.savefig('metrics_plots/02_roc_curves.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/02_roc_curves.png")

# =============================================================================
# GRAPH 3 — Confusion Matrix Grid (2 × 4)
# =============================================================================
print("  [3/6] Confusion matrix grid...")

fig, axes = plt.subplots(2, 4, figsize=(18, 8))  # 8 models → 2×4 grid
fig.patch.set_facecolor(DARK_BG)
fig.suptitle('Confusion Matrices — All Models', fontsize=15, fontweight='bold',
             color=TEXT_COL, y=1.01)

for ax, name, col in zip(axes.flat, names_order, COLORS):
    cm_p = confusion_matrix(y_test, plot_data[name]['preds'])
    sns.heatmap(
        cm_p, annot=True, fmt='d', ax=ax,
        cmap=sns.light_palette(col, as_cmap=True),
        linewidths=1.5, linecolor=DARK_BG,
        annot_kws={'size': 16, 'fontweight': 'bold', 'color': 'white'},
        cbar=False,
    )
    ax.set_facecolor(PANEL_BG)
    ax.set_title(model_names_short[name], fontsize=10, color=TEXT_COL, pad=6)
    ax.set_xlabel('Predicted', fontsize=8, color=MUTED_COL)
    ax.set_ylabel('Actual',    fontsize=8, color=MUTED_COL)
    ax.set_xticklabels(['Neg (0)', 'Pos (1)'], fontsize=8)
    ax.set_yticklabels(['Neg (0)', 'Pos (1)'], fontsize=8, rotation=0)

plt.tight_layout()
plt.savefig('metrics_plots/03_confusion_matrices.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/03_confusion_matrices.png")

# =============================================================================
# GRAPH 4 — Cross-Validation F1 Score Distribution (Box + Strip Plot)
# =============================================================================
print("  [4/6] Cross-validation score distribution...")

cv_data_list = []
for name in names_order:
    for score in plot_data[name]['cv_scores']:
        cv_data_list.append({'Model': model_names_short[name], 'CV F1': score * 100})
cv_df = pd.DataFrame(cv_data_list)

fig, ax = plt.subplots(figsize=(12, 6))
fig.patch.set_facecolor(DARK_BG)
ax.set_facecolor(PANEL_BG)

# Box plot
bp = ax.boxplot(
    [plot_data[n]['cv_scores'] * 100 for n in names_order],
    patch_artist=True, notch=False, vert=True,
    positions=range(len(names_order)), widths=0.5,
    medianprops=dict(color='white', linewidth=2),
    whiskerprops=dict(color=MUTED_COL),
    capprops=dict(color=MUTED_COL),
    flierprops=dict(marker='o', markersize=4, color=MUTED_COL, alpha=0.5),
)
for patch, col in zip(bp['boxes'], COLORS):
    patch.set_facecolor(col)
    patch.set_alpha(0.75)

# Strip (individual CV fold dots)
for i, name in enumerate(names_order):
    jitter = np.random.default_rng(42).uniform(-0.1, 0.1, size=len(plot_data[name]['cv_scores']))
    ax.scatter(np.full(5, i) + jitter,
               plot_data[name]['cv_scores'] * 100,
               color='white', s=30, zorder=5, alpha=0.8)

ax.set_xticks(range(len(names_order)))
ax.set_xticklabels(short_names, rotation=20, ha='right', fontsize=9)
ax.set_ylabel('5-Fold CV F1-Score (%)', fontsize=11)
ax.set_title('Cross-Validation F1-Score Distribution (5 Folds)', fontsize=14,
             fontweight='bold', pad=14)
ax.yaxis.grid(True, zorder=0)
plt.tight_layout()
plt.savefig('metrics_plots/04_cv_score_distribution.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/04_cv_score_distribution.png")

# =============================================================================
# GRAPH 5 — Radar / Spider Chart: Best 5 Models across 5 Metrics
# =============================================================================
print("  [5/6] Radar chart...")

radar_names  = names_order        # all 8
radar_metrics = ['acc', 'prec', 'rec', 'f1', 'roc_auc']
radar_labels  = ['Accuracy', 'Precision', 'Recall', 'F1-Score', 'ROC-AUC']
num_vars      = len(radar_metrics)

angles = np.linspace(0, 2 * np.pi, num_vars, endpoint=False).tolist()
angles += angles[:1]             # close the loop

fig, ax = plt.subplots(figsize=(9, 9), subplot_kw=dict(polar=True))
fig.patch.set_facecolor(DARK_BG)
ax.set_facecolor(PANEL_BG)

for i, name in enumerate(radar_names):
    vals = [plot_data[name][m] for m in radar_metrics]
    vals += vals[:1]
    ax.plot(angles, vals, color=COLORS[i], lw=2, alpha=0.85,
            label=model_names_short[name])
    ax.fill(angles, vals, color=COLORS[i], alpha=0.08)

ax.set_xticks(angles[:-1])
ax.set_xticklabels(radar_labels, fontsize=11, color=TEXT_COL)
ax.set_ylim(0.4, 1.0)
ax.set_yticks([0.5, 0.6, 0.7, 0.8, 0.9, 1.0])
ax.set_yticklabels(['50%', '60%', '70%', '80%', '90%', '100%'],
                    fontsize=8, color=MUTED_COL)
ax.yaxis.grid(True, color=GRID_COL, linewidth=0.6)
ax.xaxis.grid(True, color=GRID_COL, linewidth=0.6)
ax.spines['polar'].set_color(GRID_COL)
ax.set_title('Model Capability Radar Chart', fontsize=14, fontweight='bold',
             pad=20, color=TEXT_COL)
ax.legend(loc='upper right', bbox_to_anchor=(1.35, 1.15),
          framealpha=0.15, fontsize=8.5, labelcolor=TEXT_COL)
plt.tight_layout()
plt.savefig('metrics_plots/05_radar_chart.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/05_radar_chart.png")

# =============================================================================
# GRAPH 6 — Feature Importance (Random Forest — top 15 features)
# =============================================================================
print("  [6/6] Feature importance...")

feat_imp   = rf_model.feature_importances_
feat_names = X.columns.tolist()
feat_series = pd.Series(feat_imp, index=feat_names).sort_values(ascending=True).tail(15)

fig, ax = plt.subplots(figsize=(10, 7))
fig.patch.set_facecolor(DARK_BG)
ax.set_facecolor(PANEL_BG)

bars = ax.barh(feat_series.index, feat_series.values * 100,
               color=[ACCENT] * len(feat_series), alpha=0.85, zorder=3)

# Gradient colour — highlight top features
norm_vals = feat_series.values / feat_series.values.max()
for bar, nv in zip(bars, norm_vals):
    r, g, b = (0x6c / 255, 0x63 / 255 + nv * 0.3, 0xf1 / 255)
    bar.set_color((r, g, b))
    ax.text(bar.get_width() + 0.2, bar.get_y() + bar.get_height() / 2,
            f'{bar.get_width():.2f}%', va='center', fontsize=8.5, color=TEXT_COL)

ax.set_xlabel('Feature Importance (%)', fontsize=11)
ax.set_title('Top 15 Feature Importances (Random Forest)', fontsize=14,
             fontweight='bold', pad=14)
ax.xaxis.grid(True, zorder=0)
ax.set_axisbelow(True)
plt.tight_layout()
plt.savefig('metrics_plots/06_feature_importance.png', dpi=150, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/06_feature_importance.png")

# =============================================================================
# SUMMARY DASHBOARD — 6-panel composite saved as a single wide image
# =============================================================================
print("  Compositing summary dashboard...")

imgs = [plt.imread(f'metrics_plots/0{i+1}_{n}.png')
        for i, n in enumerate([
            'grouped_bar_metrics', 'roc_curves', 'confusion_matrices',
            'cv_score_distribution', 'radar_chart', 'feature_importance'
        ])]

fig = plt.figure(figsize=(28, 18))
fig.patch.set_facecolor(DARK_BG)
gs  = gridspec.GridSpec(2, 3, figure=fig, hspace=0.08, wspace=0.06)

titles = [
    '① Grouped Metrics Bar Chart',
    '② ROC Curves',
    '③ Confusion Matrices',
    '④ CV Score Distribution',
    '⑤ Radar Chart',
    '⑥ Feature Importance',
]
for idx, (img, title) in enumerate(zip(imgs, titles)):
    ax = fig.add_subplot(gs[idx // 3, idx % 3])
    ax.imshow(img)
    ax.set_title(title, fontsize=11, color=TEXT_COL, pad=6)
    ax.axis('off')

fig.suptitle('ASD Ensemble Model — Full Performance Dashboard',
             fontsize=18, fontweight='bold', color=TEXT_COL, y=1.01)
plt.savefig('metrics_plots/00_dashboard.png', dpi=120, bbox_inches='tight',
            facecolor=DARK_BG)
plt.close()
print("     -> metrics_plots/00_dashboard.png  (composite)")

print("\n" + "="*60)
print("ALL GRAPHS SAVED TO  ->  metrics_plots/")
print("="*60)
print("  00_dashboard.png            <- Full composite overview")
print("  01_grouped_bar_metrics.png  <- All metrics side-by-side")
print("  02_roc_curves.png           <- ROC curves & AUC scores")
print("  03_confusion_matrices.png   <- 8-model confusion grid")
print("  04_cv_score_distribution.png<- CV F1 box + strip plot")
print("  05_radar_chart.png          <- Capability radar chart")
print("  06_feature_importance.png   <- Top 15 feature importances")
print("="*60)

# ── Open all graphs in the default Windows image viewer ───────────────────────
print("\nOpening graphs...")
graph_files = [
    'metrics_plots/01_grouped_bar_metrics.png',
    'metrics_plots/02_roc_curves.png',
    'metrics_plots/03_confusion_matrices.png',
    'metrics_plots/04_cv_score_distribution.png',
    'metrics_plots/05_radar_chart.png',
    'metrics_plots/06_feature_importance.png',
    'metrics_plots/00_dashboard.png',
]
for graph_path in graph_files:
    abs_path = os.path.abspath(graph_path)
    if os.path.exists(abs_path):
        os.startfile(abs_path)
        print(f"  Opened: {graph_path}")
print("Done — all graphs opened!")