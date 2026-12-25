
import { motion } from 'framer-motion';
import {
    ArrowLeft,
    ArrowRight,
    Bot,
    Check,
    CheckCircle2,
    Code2,
    Database,
    GitBranch,
    LockKeyhole,
    Radio,
    Rocket,
    Server,
    Sparkles,
    Trophy,
    Users,
    Workflow,
    Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const phases = [
    {
        id: 1,
        title: 'Project Architecture & Foundation',
        subtitle: 'Building the foundation',
        description:
            'Established the project structure, development environment and foundational architecture for WicketPulse. Defined the frontend, backend, database and shared application structure.',
        icon: Workflow,
        technologies: ['React', 'Vite', 'TypeScript', 'Node.js', 'Express.js', 'MongoDB'],
        highlights: [
            'Project architecture and folder structure',
            'Frontend and backend foundation',
            'Environment configuration',
            'Shared application configuration',
            'Initial API foundation',
        ],
    },
    {
        id: 2,
        title: 'Authentication & Match Management',
        subtitle: 'Identity and match operations',
        description:
            'Developed the authentication foundation and match management capabilities to support user access, protected operations and organized cricket match data.',
        icon: LockKeyhole,
        technologies: ['TypeScript', 'Express.js', 'MongoDB', 'Mongoose', 'JWT'],
        highlights: [
            'User authentication and authorization',
            'Protected application routes and APIs',
            'Match management functionality',
            'Database models and validation',
            'User and match-related operations',
        ],
    },
    {
        id: 3,
        title: 'Cricket Engine & Live Simulator',
        subtitle: 'Bringing cricket to life',
        description:
            'Developed the cricket engine and match simulation foundation to represent match progression, scoring events and cricket-related information.',
        icon: Trophy,
        technologies: ['TypeScript', 'Node.js', 'Express.js', 'MongoDB'],
        highlights: [
            'Cricket match engine',
            'Scoring and match progression',
            'Ball-by-ball event handling',
            'Match simulation functionality',
            'Match-related data management',
        ],
    },
    {
        id: 4,
        title: 'Real-Time WebSocket System',
        subtitle: 'Every update. Every moment.',
        description:
            'Implemented the real-time communication foundation to deliver match updates and support interactive live match experiences through WebSocket connections.',
        icon: Radio,
        technologies: ['WebSocket', 'Node.js', 'TypeScript', 'React'],
        highlights: [
            'Native WebSocket integration',
            'Real-time match communication',
            'Match-specific subscriptions',
            'Live event delivery',
            'Connection and synchronization handling',
        ],
    },
    {
        id: 5,
        title: 'Predictions & Fan Community',
        subtitle: 'Making cricket interactive',
        description:
            'Expanded WicketPulse beyond live scoring with prediction-based experiences, leaderboard functionality and fan community interactions.',
        icon: Users,
        technologies: ['React', 'TypeScript', 'Express.js', 'MongoDB'],
        highlights: [
            'Match prediction functionality',
            'Prediction performance tracking',
            'Leaderboard and rankings',
            'Fan community features',
            'Interactive match discussions',
        ],
    },
    {
        id: 6,
        title: 'AI Intelligence Integration',
        subtitle: 'Adding intelligence to cricket',
        description:
            'Integrated AI capabilities into the cricket experience with asynchronous AI processing, contextual match insights and the Ask the Match experience.',
        icon: Bot,
        technologies: ['Google Gemini', 'Groq', 'Node.js', 'TypeScript'],
        highlights: [
            'AI-powered match insights',
            'Ask the Match experience',
            'Gemini primary AI provider',
            'Groq backup provider',
            'Asynchronous AI processing',
        ],
    },
    {
        id: 7,
        title: 'Premium UI, Testing & Deployment',
        subtitle: 'Preparing for production',
        description:
            'Completed the final development milestone with frontend refinement, application testing, build verification and deployment preparation.',
        icon: Rocket,
        technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Vercel', 'Render'],
        highlights: [
            'Responsive frontend experience',
            'Application testing and validation',
            'TypeScript and production build checks',
            'Frontend and backend deployment preparation',
            'Final application refinement',
        ],
    },
];

const containerVariants = {
    hidden: {},
    visible: {
        transition: { staggerChildren: 0.1 },
    },
};

const cardVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.55, ease: 'easeOut' as const },
    },
};

const headingClass =
    'font-display font-bold tracking-tight text-slate-900 dark:text-white';

const mutedClass = 'text-slate-600 dark:text-slate-400';

export function DevelopmentPage() {
    return (
        <div className="space-y-16 pb-16">

            {/* PAGE HEADER */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="relative isolate overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-emerald-50 px-6 py-16 text-center shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-emerald-950/30 sm:px-12 sm:py-20"
            >
                <div className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[100px]" />
                </div>

                <Link
                    to="/"
                    className="mb-10 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Home
                </Link>

                <div className="mx-auto max-w-3xl">
                    <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <GitBranch className="h-7 w-7" />
                    </div>

                    <p className="mb-4 text-xs font-bold tracking-[0.25em] text-emerald-600 dark:text-emerald-400">
                        THE STORY BEHIND WICKETPULSE
                    </p>

                    <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl">
                        From an Idea to
                        <span className="text-emerald-600 dark:text-emerald-400">
                            {' '}Reality.
                        </span>
                    </h1>

                    <p className={`mx-auto mt-6 max-w-2xl text-sm leading-8 sm:text-base ${mutedClass}`}>
                        Every great platform starts with an idea. Explore how WicketPulse
                        evolved through seven structured development phases, combining
                        modern engineering, real-time cricket experiences and AI-powered
                        intelligence into one platform.
                    </p>
                </div>

                {/* COMPLETION SUMMARY */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.35, duration: 0.5 }}
                    className="mx-auto mt-12 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4"
                >
                    {[
                        { value: '07', label: 'Development Phases' },
                        { value: '07/07', label: 'Phases Completed' },
                        { value: '100%', label: 'Roadmap Progress' },
                        { value: '1', label: 'Unified Platform' },
                    ].map((item) => (
                        <div
                            key={item.label}
                            className="rounded-xl border border-slate-200 bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/70 dark:shadow-none"
                        >
                            <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {item.value}
                            </p>
                            <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                {item.label}
                            </p>
                        </div>
                    ))}
                </motion.div>
            </motion.section>

            {/* JOURNEY INTRODUCTION */}
            <section className="mx-auto max-w-3xl text-center">
                <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
                    DEVELOPMENT ROADMAP
                </p>
                <h2 className={`${headingClass} text-3xl`}>
                    Seven phases. One vision.
                </h2>
                <p className={`mt-4 text-sm leading-7 ${mutedClass}`}>
                    Each phase contributed to a different part of the WicketPulse
                    ecosystem, building a complete application from its foundational
                    architecture to its final platform experience.
                </p>
            </section>

            {/* PROGRESS BAR */}
            <section className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 sm:p-8">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                            Overall Development Progress
                        </p>
                        <p className={`mt-1 text-xs ${mutedClass}`}>
                            All seven development milestones completed.
                        </p>
                    </div>
                    <span className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        100%
                    </span>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: '100%' }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.5, ease: 'easeOut' }}
                        className="h-full rounded-full bg-emerald-500"
                    />
                </div>

                <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>Phase 1: Foundation</span>
                    <span>Phase 7: Deployment & Refinement</span>
                </div>
            </section>

            {/* DEVELOPMENT TIMELINE */}
            <section>
                <div className="mb-10 text-center">
                    <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
                        THE COMPLETE JOURNEY
                    </p>
                    <h2 className={`${headingClass} text-3xl`}>
                        Development Milestones
                    </h2>
                </div>

                <div className="relative">
                    {/* TIMELINE LINE */}
                    <div className="absolute bottom-8 left-[19px] top-8 w-px bg-emerald-500/30 sm:left-6" />

                    <motion.div
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.05 }}
                        variants={containerVariants}
                        className="space-y-6"
                    >
                        {phases.map((phase) => {
                            const Icon = phase.icon;

                            return (
                                <motion.article
                                    key={phase.id}
                                    variants={cardVariants}
                                    className="relative pl-12 sm:pl-16"
                                >
                                    {/* TIMELINE MARKER */}
                                    <div className="absolute left-0 top-7 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-emerald-500/40 bg-white text-emerald-600 shadow-lg shadow-emerald-500/10 dark:bg-slate-900 dark:text-emerald-400 sm:h-12 sm:w-12">
                                        <Check className="h-5 w-5" />
                                    </div>

                                    <motion.div
                                        whileHover={{ y: -3 }}
                                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none dark:hover:border-emerald-500/40 sm:p-7"
                                    >
                                        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                                            <div className="flex items-start gap-4">
                                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                    <Icon className="h-6 w-6" />
                                                </div>

                                                <div>
                                                    <p className="mb-2 text-[10px] font-bold tracking-[0.15em] text-emerald-600 dark:text-emerald-400">
                                                        DEVELOPMENT PHASE{' '}
                                                        {String(phase.id).padStart(2, '0')}
                                                    </p>
                                                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                                                        {phase.title}
                                                    </h3>
                                                    <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                                        {phase.subtitle}
                                                    </p>
                                                </div>
                                            </div>

                                            <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Completed
                                            </span>
                                        </div>

                                        <p className={`mt-6 text-sm leading-7 ${mutedClass}`}>
                                            {phase.description}
                                        </p>

                                        {/* HIGHLIGHTS */}
                                        <div className="mt-6">
                                            <p className="mb-3 text-xs font-bold tracking-wider text-slate-800 dark:text-slate-200">
                                                KEY IMPLEMENTATIONS
                                            </p>

                                            <div className="grid gap-3 sm:grid-cols-2">
                                                {phase.highlights.map((highlight) => (
                                                    <div
                                                        key={highlight}
                                                        className="flex items-start gap-2.5 text-xs leading-6 text-slate-600 dark:text-slate-400"
                                                    >
                                                        <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                        {highlight}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* TECHNOLOGIES */}
                                        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
                                            <p className="mb-3 text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                                                TECHNOLOGIES & TOOLS
                                            </p>

                                            <div className="flex flex-wrap gap-2">
                                                {phase.technologies.map((tech) => (
                                                    <span
                                                        key={tech}
                                                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                                    >
                                                        {tech}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </motion.div>
                                </motion.article>
                            );
                        })}
                    </motion.div>
                </div>
            </section>

            {/* ARCHITECTURE SUMMARY */}
            <section className="rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900 sm:p-10">
                <div className="mb-8 text-center">
                    <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
                        UNDER THE HOOD
                    </p>
                    <h2 className={`${headingClass} text-3xl`}>
                        Built on modern technology.
                    </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        {
                            icon: Code2,
                            title: 'Frontend',
                            detail: 'React, Vite, TypeScript and Tailwind CSS',
                        },
                        {
                            icon: Server,
                            title: 'Backend',
                            detail: 'Node.js, Express.js and REST APIs',
                        },
                        {
                            icon: Database,
                            title: 'Database',
                            detail: 'MongoDB Atlas and Mongoose',
                        },
                        {
                            icon: Zap,
                            title: 'Real-Time & AI',
                            detail: 'WebSocket, Gemini and Groq',
                        },
                    ].map((item) => {
                        const Icon = item.icon;

                        return (
                            <motion.div
                                key={item.title}
                                whileHover={{ y: -4 }}
                                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                            >
                                <Icon className="mb-4 h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                                <h3 className="font-semibold text-slate-900 dark:text-white">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400">
                                    {item.detail}
                                </p>
                            </motion.div>
                        );
                    })}
                </div>
            </section>

            {/* FINAL SECTION */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-white to-emerald-50 px-6 py-14 text-center dark:from-slate-900 dark:to-emerald-950/30 sm:px-12"
            >
                <Sparkles className="mx-auto mb-5 h-8 w-8 text-emerald-600 dark:text-emerald-400" />

                <h2 className={`${headingClass} text-3xl`}>
                    The journey continues.
                </h2>

                <p className={`mx-auto mt-4 max-w-xl text-sm leading-7 ${mutedClass}`}>
                    Seven development phases established the WicketPulse platform.
                    The focus now is on continuously improving the cricket experience,
                    performance and visual quality.
                </p>

                <Link
                    to="/matches"
                    className="mt-8 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-500"
                >
                    Explore WicketPulse
                    <ArrowRight className="h-4 w-4" />
                </Link>
            </motion.section>
        </div>
    );
}
