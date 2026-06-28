import NearbyClinics from './NearbyClinics.jsx'
import {
  Stethoscope, Brain, Heart, CheckCircle2, ArrowRight,
  Microscope, ClipboardList, Activity, Users, Zap,
  BookOpen, Shield, Star, ChevronDown, MapPin,
} from 'lucide-react'
import { useState } from 'react'

/* ── Data ──────────────────────────────────────────────────────── */
const DIAGNOSTIC_METHODS = [
  {
    id: 'dsm5',
    icon: <ClipboardList size={22} />,
    color: '#6366f1',
    title: 'DSM-5 Clinical Criteria',
    summary: 'The gold-standard framework used by licensed clinicians worldwide.',
    detail: [
      'Persistent deficits in social communication and social interaction across multiple contexts.',
      'Restricted, repetitive patterns of behaviour, interests, or activities (at least 2 of 4 criteria met).',
      'Symptoms must be present in the early developmental period (though may not manifest fully until later).',
      'Symptoms cause clinically significant impairment in social, occupational, or other important areas.',
      'The disturbances are not better explained by intellectual disability or global developmental delay.',
    ],
  },
  {
    id: 'ados2',
    icon: <Activity size={22} />,
    color: '#a855f7',
    title: 'ADOS-2 (Autism Diagnostic Observation Schedule)',
    summary: 'Semi-structured, standardised assessment of communication, social interaction and play.',
    detail: [
      'Considered the "gold standard" observational tool — used across 5 modules from toddlers to adults.',
      'Module selection is based on the individual\'s expressive language level and age.',
      'Trained clinicians use standardised activities and materials to elicit social and communicative behaviours.',
      'Scores are converted into calibrated severity scores (CSS) for consistent cross-comparability.',
      'Takes 40–60 minutes and must be administered by a certified assessor.',
    ],
  },
  {
    id: 'adir',
    icon: <BookOpen size={22} />,
    color: '#ec4899',
    title: 'ADI-R (Autism Diagnostic Interview — Revised)',
    summary: 'Comprehensive parent/caregiver interview covering developmental history.',
    detail: [
      'A structured, investigator-based interview conducted with the caregiver of the individual being assessed.',
      'Covers three core domains: reciprocal social interaction, communication & language, and restricted/repetitive behaviours.',
      'Retrospectively examines developmental history, particularly behaviours between ages 4–5.',
      'Scores from ADI-R are often used in conjunction with ADOS-2 to create a comprehensive diagnostic picture.',
      'Takes 1.5–3 hours and requires a trained clinical interviewer.',
    ],
  },
  {
    id: 'neuropsych',
    icon: <Brain size={22} />,
    color: '#14b8a6',
    title: 'Neuropsychological & Cognitive Testing',
    summary: 'Standardised tests to assess IQ, executive function, memory and attention profiles.',
    detail: [
      'Tools such as WAIS-IV (adults) or WISC-V (children) measure full-scale IQ across verbal and non-verbal domains.',
      'Executive function batteries assess working memory, cognitive flexibility, planning, and inhibitory control.',
      'Results help distinguish ASD from ADHD, anxiety disorders, and intellectual disabilities.',
      'Adaptive behaviour scales (Vineland-3) measure real-world daily living skills.',
      'Sensory processing profiles (SPM-2) identify sensory sensitivities that inform support planning.',
    ],
  },
  {
    id: 'speech',
    icon: <Stethoscope size={22} />,
    color: '#f59e0b',
    title: 'Speech-Language & Occupational Evaluation',
    summary: 'Specialist assessments of communication, sensory and motor profiles.',
    detail: [
      'Speech-language pathologists assess pragmatic language, prosody, articulation and social communication.',
      'Tools include the CELF-5, Social Communication Questionnaire (SCQ) and CASL-2.',
      'Occupational therapists assess fine/gross motor skills, sensory integration and adaptive functioning.',
      'Sensory processing evaluations identify hyper- or hypo-sensitivities to input across all modalities.',
      'Combined findings directly inform individualised intervention and education plans (IEP/EHCP).',
    ],
  },
]

const TREATMENT_APPROACHES = [
  {
    id: 'aba',
    icon: <Zap size={22} />,
    color: '#6366f1',
    title: 'Applied Behavior Analysis (ABA)',
    badge: 'Most Researched',
    badgeColor: '#6366f1',
    summary: 'Data-driven, individualised behaviour-based intervention with the strongest evidence base.',
    detail: [
      'Uses principles of learning theory to increase helpful behaviours and reduce those that impair quality of life.',
      'Naturalistic DTT (Discrete Trial Training) and NET (Natural Environment Teaching) are modern ABA formats.',
      'Early Intensive Behavioral Intervention (EIBI): 20–40 hrs/week for children under 5 shows significant outcomes.',
      'Parent-implemented ABA (PIBA) extends gains to home and community settings.',
      'Ongoing data collection allows real-time programme adjustments by board-certified behaviour analysts (BCBAs).',
    ],
  },
  {
    id: 'speech-therapy',
    icon: <Stethoscope size={22} />,
    color: '#a855f7',
    title: 'Speech-Language Therapy (SLT)',
    badge: 'Core Intervention',
    badgeColor: '#a855f7',
    summary: 'Addresses communication from pre-verbal to advanced social language.',
    detail: [
      'AAC (Augmentative and Alternative Communication): PECS, high-tech speech generating devices, sign language.',
      'Social Communication Interventions: SCERTS (Social Communication, Emotional Regulation, Transactional Support).',
      'Pragmatic language work: turn-taking, topic maintenance, inferencing, non-literal language comprehension.',
      'Verbal Behavior (VB) therapy targets mands, tacts and intraverbals using Skinner\'s analysis of language.',
      'Joint action routines and peer-mediated strategies build functional communication in natural settings.',
    ],
  },
  {
    id: 'cbt',
    icon: <Brain size={22} />,
    color: '#ec4899',
    title: 'Cognitive Behavioral Therapy (CBT)',
    badge: 'Adolescents & Adults',
    badgeColor: '#ec4899',
    summary: 'Modified CBT protocols address anxiety, depression and emotional regulation in autistic individuals.',
    detail: [
      'Standard CBT is adapted with visual supports, concrete examples and reduced reliance on abstract reasoning.',
      'Exploring the Workplace for Employees with ASD (EWE) and CBT-ASD protocols are manualized programs.',
      'Emotion identification training (e.g., Comic Strip Conversations) builds emotional vocabulary and regulation.',
      'Exposure and Response Prevention (ERP) effectively addresses co-occurring OCD which affects ~17% of autistic people.',
      'Group CBT programmes promote peer learning and normalise autistic experiences, reducing shame and isolation.',
    ],
  },
  {
    id: 'ot',
    icon: <Heart size={22} />,
    color: '#14b8a6',
    title: 'Occupational Therapy (OT)',
    badge: 'Sensory & Daily Living',
    badgeColor: '#14b8a6',
    summary: 'Develops independence in daily activities and addresses sensory-motor challenges.',
    detail: [
      'Sensory Integration Therapy (Ayres SI) targets sensory processing difficulties in a controlled, playful environment.',
      'Fine motor skill development: handwriting (using tools like Write-from-the-Start), scissors use, and self-care routines.',
      'Adaptive equipment recommendations (weighted blankets, ear defenders, fidgets) personalised to sensory profiles.',
      'ZONES of Regulation® curriculum builds self-regulation and executive function skills.',
      'Life skills coaching: cooking, public transport navigation, budgeting — crucial for adolescents and adults.',
    ],
  },
  {
    id: 'social-skills',
    icon: <Users size={22} />,
    color: '#f59e0b',
    title: 'Social Skills Training (SST)',
    badge: 'Peer Interaction',
    badgeColor: '#f59e0b',
    summary: 'Structured programmes that teach, practice and generalise social competencies.',
    detail: [
      'PEERS® (Programme for the Education and Enrichment of Relational Skills) — evidence-based for teens and adults.',
      'Social Thinking® framework teaches social cognitive concepts: expected vs. unexpected behaviour, flexible thinking.',
      'Social Stories™ (Carol Gray) — personalised narratives that explain social situations and expected responses.',
      'Video modelling and video self-modelling: learners observe and imitate social scenarios via recorded footage.',
      'Generalisation sessions occur in community settings (cafes, shops, parks) to transfer skills beyond the clinic.',
    ],
  },
  {
    id: 'pharmacological',
    icon: <Microscope size={22} />,
    color: '#ef4444',
    title: 'Pharmacological Supports',
    badge: 'Co-occurring Conditions',
    badgeColor: '#ef4444',
    summary: 'Medications address co-occurring conditions — not core ASD traits — always alongside therapy.',
    detail: [
      'FDA-approved: Risperidone and Aripiprazole for irritability and severe behavioural challenges in children.',
      'SSRIs (Fluoxetine, Sertraline): treat co-occurring anxiety and OCD; evidence mixed for core ASD features.',
      'Stimulants / Atomoxetine / Guanfacine: address co-occurring ADHD symptoms (found in ~50–70% of autistic individuals).',
      'Melatonin: widely used for sleep disturbances, which affect up to 80% of autistic people.',
      'No medication treats core autism; pharmacotherapy is always adjunctive and monitored regularly by a psychiatrist.',
    ],
  },
  {
    id: 'teacch',
    icon: <Shield size={22} />,
    color: '#06b6d4',
    title: 'TEACCH Structured Teaching',
    badge: 'Environmental Design',
    badgeColor: '#06b6d4',
    summary: 'Adapts the physical environment to the cognitive strengths of autistic learners.',
    detail: [
      'Developed at the University of North Carolina; emphasises visual structure, predictability and independence.',
      'Physical structure: clear, visually defined work and activity areas minimise distractions and transitions anxiety.',
      'Visual schedules (object-based, photo-based, symbol-based, written) reduce uncertainty and transition difficulties.',
      'Work systems communicate what to do, how much to do, when finished, and what comes next — autonomously.',
      'Widely used in specialist schools, day services and supported living arrangements across the globe.',
    ],
  },
]

/* ── Sub-components ────────────────────────────────────────────── */
function ExpandableCard({ item, accentColor }) {
  const [open, setOpen] = useState(false)
  return (
    <div
      className={`ds-card ${open ? 'ds-card-open' : ''}`}
      style={{ '--ds-accent': accentColor || item.color }}
    >
      <button className="ds-card-header" onClick={() => setOpen(o => !o)}>
        <div className="ds-card-icon" style={{ background: `${item.color}18`, color: item.color }}>
          {item.icon}
        </div>
        <div className="ds-card-titles">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h4 className="ds-card-title">{item.title}</h4>
            {item.badge && (
              <span className="ds-badge" style={{ background: `${item.badgeColor}18`, color: item.badgeColor, borderColor: `${item.badgeColor}30` }}>
                {item.badge}
              </span>
            )}
          </div>
          <p className="ds-card-summary">{item.summary}</p>
        </div>
        <ChevronDown
          size={18}
          className="ds-chevron"
          style={{ transform: open ? 'rotate(180deg)' : 'none', color: 'var(--text-muted)', flexShrink: 0 }}
        />
      </button>
      {open && (
        <div className="ds-card-detail animate-fade-in">
          <ul className="ds-detail-list">
            {item.detail.map((point, i) => (
              <li key={i} className="ds-detail-item">
                <CheckCircle2 size={14} style={{ color: item.color, flexShrink: 0, marginTop: '2px' }} />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ── Page ──────────────────────────────────────────────────────── */
export default function DiagnosticSupport() {
  return (
    <div className="ds-page animate-fade-in">

      {/* Hero Banner */}
      <div className="ds-hero">
        <div className="ds-hero-icon">
          <Stethoscope size={32} />
        </div>
        <div>
          <h2 className="ds-hero-title">Diagnostic Methods & Treatment Approaches</h2>
          <p className="ds-hero-sub">
            Evidence-based clinical guidance on how ASD is assessed and supported across the lifespan.
            All information is based on current international clinical standards (DSM-5, NICE Guidelines, SIGN 145).
          </p>
        </div>
      </div>

      {/* Nearby Clinics */}
      <section className="ds-section">
        <div className="ds-section-header">
          <div className="ds-section-icon" style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>
            <MapPin size={20} />
          </div>
          <div>
            <h3 className="ds-section-title">Find Support Near You</h3>
            <p className="ds-section-sub">
              Healthcare facilities and specialist clinics in your area that may provide ASD assessments and support services.
            </p>
          </div>
        </div>
        <NearbyClinics />
      </section>

      {/* Diagnostic Methods Section */}
      <section className="ds-section">
        <div className="ds-section-header">
          <div className="ds-section-icon" style={{ background: 'rgba(99,102,241,0.12)', color: '#6366f1' }}>
            <Microscope size={20} />
          </div>
          <div>
            <h3 className="ds-section-title">Current Diagnostic Methods</h3>
            <p className="ds-section-sub">
              A formal ASD diagnosis requires a multi-disciplinary assessment combining several tools below.
              No single test alone is sufficient — diagnosis is always a clinical judgement.
            </p>
          </div>
        </div>
        <div className="ds-cards">
          {DIAGNOSTIC_METHODS.map(m => <ExpandableCard key={m.id} item={m} />)}
        </div>
      </section>

      {/* Treatment Approaches Section */}
      <section className="ds-section">
        <div className="ds-section-header">
          <div className="ds-section-icon" style={{ background: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
            <Heart size={20} />
          </div>
          <div>
            <h3 className="ds-section-title">Current Treatment Approaches</h3>
            <p className="ds-section-sub">
              There is no single "cure" for autism. Effective support is personalised, strength-based,
              and draws from multiple evidence-based interventions simultaneously.
            </p>
          </div>
        </div>
        <div className="ds-cards">
          {TREATMENT_APPROACHES.map(t => <ExpandableCard key={t.id} item={t} />)}
        </div>
      </section>

    </div>
  )
}
