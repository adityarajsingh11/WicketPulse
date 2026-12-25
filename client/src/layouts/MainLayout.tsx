// // import { Activity, LogOut, Menu, Monitor, Moon, Shield, Sun, X } from 'lucide-react';
// // import { useState } from 'react';
// // import { Link, NavLink, Outlet } from 'react-router-dom';
// // import { NotificationSettingsBar } from '../components/NotificationSettingsBar';
// // import { BRAND } from '../constants/appConfig';
// // import { useAuth } from '../context/AuthContext';
// // import { type ThemePreference, useTheme } from '../context/ThemeContext';

// // interface NavItem {
// //   readonly to: string;
// //   readonly label: string;
// //   readonly end?: boolean;
// // }

// // const navItems: readonly NavItem[] = [
// //   { to: '/', label: 'Overview', end: true },
// //   { to: '/matches', label: 'Matches' },
// //   { to: '/leaderboard', label: 'Leaderboard' },
// //   { to: '/status', label: 'Status' }
// // ];

// // const THEME_OPTIONS: ReadonlyArray<{
// //   value: ThemePreference;
// //   label: string;
// //   icon: typeof Moon;
// // }> = [
// //   { value: 'dark', label: 'Dark', icon: Moon },
// //   { value: 'light', label: 'Light', icon: Sun },
// //   { value: 'system', label: 'System', icon: Monitor }
// // ];

// // function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
// //   const { theme, setTheme } = useTheme();

// //   return (
// //     <div
// //       role="group"
// //       aria-label="Theme preference"
// //       className="inline-flex items-center rounded-lg border border-pitch-700 bg-pitch-900 p-0.5"
// //     >
// //       {THEME_OPTIONS.map((opt) => {
// //         const Icon = opt.icon;
// //         const active = theme === opt.value;
// //         return (
// //           <button
// //             key={opt.value}
// //             type="button"
// //             onClick={() => setTheme(opt.value)}
// //             aria-label={`${opt.label} theme`}
// //             aria-pressed={active}
// //             title={`${opt.label} theme`}
// //             className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
// //               active
// //                 ? 'bg-pitch-800 text-pulse-400 shadow-sm'
// //                 : 'text-zinc-400 hover:text-zinc-100'
// //             }`}
// //           >
// //             <Icon className="h-3.5 w-3.5" />
// //             {!compact && <span className="hidden lg:inline">{opt.label}</span>}
// //           </button>
// //         );
// //       })}
// //     </div>
// //   );
// // }

// // export function MainLayout() {
// //   const { user, isAuthenticated, isAdmin, logout } = useAuth();
// //   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

// //   return (
// //     <div className="flex min-h-screen flex-col bg-pitch-950 text-zinc-100 transition-colors duration-200">
// //       <header className="sticky top-0 z-20 border-b border-pitch-700/70 bg-pitch-950/90 backdrop-blur-md">
// //         <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
// //           <Link
// //             to="/"
// //             onClick={() => setMobileMenuOpen(false)}
// //             className="flex shrink-0 items-center gap-2.5"
// //           >
// //             <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-pulse-400/40 bg-pitch-900 text-pulse-lime">
// //               <Activity className="h-4 w-4" />
// //             </span>
// //             <span className="font-display text-lg font-semibold tracking-tight text-zinc-50">
// //               {BRAND.name}
// //             </span>
// //           </Link>

// //           {/* Desktop Navigation */}
// //           <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
// //             {navItems.map((item) => (
// //               <NavLink
// //                 key={item.to}
// //                 to={item.to}
// //                 end={item.end}
// //                 className={({ isActive }) =>
// //                   `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
// //                     isActive
// //                       ? 'bg-pitch-800 text-pulse-400'
// //                       : 'text-zinc-400 hover:bg-pitch-900 hover:text-zinc-100'
// //                   }`
// //                 }
// //               >
// //                 {item.label}
// //               </NavLink>
// //             ))}

// //             {isAdmin && (
// //               <NavLink
// //                 to="/admin/matches"
// //                 className={({ isActive }) =>
// //                   `inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
// //                     isActive
// //                       ? 'bg-pitch-800 text-pulse-lime'
// //                       : 'text-pulse-400 hover:bg-pitch-900'
// //                   }`
// //                 }
// //               >
// //                 <Shield className="h-3.5 w-3.5" />
// //                 Admin
// //               </NavLink>
// //             )}

// //             <span className="mx-1.5 h-4 w-px bg-pitch-700" />

// //             <ThemeSwitcher />
// //             <NotificationSettingsBar />

// //             <span className="mx-1.5 h-4 w-px bg-pitch-700" />

// //             {isAuthenticated && user ? (
// //               <div className="flex items-center gap-2">
// //                 <NavLink
// //                   to="/profile"
// //                   className="rounded-full border border-pitch-700 bg-pitch-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-pulse-400/50 hover:text-zinc-100"
// //                 >
// //                   {user.name} · <span className="text-pulse-400">{user.role}</span>
// //                 </NavLink>
// //                 <button
// //                   type="button"
// //                   onClick={logout}
// //                   className="inline-flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-pulse-400/50 hover:text-zinc-50"
// //                 >
// //                   <LogOut className="h-3.5 w-3.5" />
// //                   Logout
// //                 </button>
// //               </div>
// //             ) : (
// //               <div className="flex items-center gap-1">
// //                 <NavLink
// //                   to="/login"
// //                   className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-300 transition hover:bg-pitch-900 hover:text-zinc-50"
// //                 >
// //                   Login
// //                 </NavLink>
// //                 <NavLink
// //                   to="/signup"
// //                   className="rounded-lg bg-pulse-500 px-3 py-1.5 text-sm font-semibold text-pitch-950 transition hover:bg-pulse-400"
// //                 >
// //                   Sign up
// //                 </NavLink>
// //               </div>
// //             )}
// //           </nav>

// //           {/* Mobile Controls */}
// //           <div className="flex items-center gap-2 md:hidden">
// //             <ThemeSwitcher compact />
// //             <button
// //               type="button"
// //               onClick={() => setMobileMenuOpen((prev) => !prev)}
// //               aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
// //               aria-expanded={mobileMenuOpen}
// //               className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-pitch-700 bg-pitch-900 text-zinc-200 transition hover:border-pulse-400/50"
// //             >
// //               {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
// //             </button>
// //           </div>
// //         </div>

// //         {/* Mobile Drawer */}
// //         {mobileMenuOpen && (
// //           <nav
// //             aria-label="Mobile navigation"
// //             className="space-y-2 border-t border-pitch-700/70 bg-pitch-950 px-4 py-4 md:hidden"
// //           >
// //             <div className="grid grid-cols-2 gap-2">
// //               {navItems.map((item) => (
// //                 <NavLink
// //                   key={item.to}
// //                   to={item.to}
// //                   end={item.end}
// //                   onClick={() => setMobileMenuOpen(false)}
// //                   className={({ isActive }) =>
// //                     `rounded-lg px-3 py-2 text-sm font-medium transition ${
// //                       isActive
// //                         ? 'bg-pitch-800 text-pulse-400'
// //                         : 'bg-pitch-900 text-zinc-300 hover:text-zinc-100'
// //                     }`
// //                   }
// //                 >
// //                   {item.label}
// //                 </NavLink>
// //               ))}
// //               {isAdmin && (
// //                 <NavLink
// //                   to="/admin/matches"
// //                   onClick={() => setMobileMenuOpen(false)}
// //                   className={({ isActive }) =>
// //                     `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
// //                       isActive
// //                         ? 'bg-pitch-800 text-pulse-lime'
// //                         : 'bg-pitch-900 text-pulse-400'
// //                     }`
// //                   }
// //                 >
// //                   <Shield className="h-3.5 w-3.5" />
// //                   Admin
// //                 </NavLink>
// //               )}
// //             </div>

// //             <div className="border-t border-pitch-700/60 pt-3">
// //               <div className="mb-3 flex items-center justify-between gap-2">
// //                 <span className="text-xs font-medium text-zinc-400">Wicket Alerts</span>
// //                 <NotificationSettingsBar />
// //               </div>
// //               {isAuthenticated && user ? (
// //                 <div className="flex items-center justify-between gap-2">
// //                   <NavLink
// //                     to="/profile"
// //                     onClick={() => setMobileMenuOpen(false)}
// //                     className="rounded-full border border-pitch-700 bg-pitch-900 px-3 py-1.5 text-xs text-zinc-200"
// //                   >
// //                     {user.name} · <span className="text-pulse-400">{user.role}</span>
// //                   </NavLink>
// //                   <button
// //                     type="button"
// //                     onClick={() => {
// //                       logout();
// //                       setMobileMenuOpen(false);
// //                     }}
// //                     className="inline-flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-3 py-1.5 text-xs font-medium text-zinc-200"
// //                   >
// //                     <LogOut className="h-3.5 w-3.5" />
// //                     Logout
// //                   </button>
// //                 </div>
// //               ) : (
// //                 <div className="grid grid-cols-2 gap-2">
// //                   <NavLink
// //                     to="/login"
// //                     onClick={() => setMobileMenuOpen(false)}
// //                     className="rounded-lg border border-pitch-700 bg-pitch-900 px-3 py-2 text-center text-sm font-medium text-zinc-200"
// //                   >
// //                     Login
// //                   </NavLink>
// //                   <NavLink
// //                     to="/signup"
// //                     onClick={() => setMobileMenuOpen(false)}
// //                     className="rounded-lg bg-pulse-500 px-3 py-2 text-center text-sm font-semibold text-pitch-950"
// //                   >
// //                     Sign up
// //                   </NavLink>
// //                 </div>
// //               )}
// //             </div>
// //           </nav>
// //         )}
// //       </header>

// //       <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
// //         <Outlet />
// //       </main>

// //       <footer className="border-t border-pitch-700/60 bg-pitch-950 py-6">
// //         <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 lg:px-8">
// //           <span>
// //             {BRAND.name} — {BRAND.tagline}
// //           </span>
// //           <span>{BRAND.phaseLabel}</span>
// //         </div>
// //       </footer>
// //     </div>
// //   );
// // }






// import { motion } from 'framer-motion';
// import {
//   Activity,
//   Check,
//   ChevronDown,
//   CircleDot,
//   LogOut,
//   Menu,
//   Monitor,
//   Moon,
//   Radio,
//   Shield,
//   Sun,
//   X,
//   Zap,
// } from 'lucide-react';
// import { useState } from 'react';
// import { Link, NavLink, Outlet } from 'react-router-dom';

// import { NotificationSettingsBar } from '../components/NotificationSettingsBar';
// import { BRAND } from '../constants/appConfig';
// import { useAuth } from '../context/AuthContext';
// import {
//   type ThemePreference,
//   useTheme,
// } from '../context/ThemeContext';

// interface NavItem {
//   readonly to: string;
//   readonly label: string;
//   readonly end?: boolean;
// }

// const navItems: readonly NavItem[] = [
//   { to: '/', label: 'Overview', end: true },
//   { to: '/matches', label: 'Matches' },
//   { to: '/leaderboard', label: 'Leaderboard' },
//   { to: '/status', label: 'Status' },
// ];

// const THEME_OPTIONS: ReadonlyArray<{
//   value: ThemePreference;
//   label: string;
//   icon: typeof Moon;
// }> = [
//     { value: 'light', label: 'Light', icon: Sun },
//     { value: 'dark', label: 'Dark', icon: Moon },
//     { value: 'system', label: 'System', icon: Monitor },
//   ];

// function ThemeSwitcher() {
//   const { theme, setTheme } = useTheme();
//   const [open, setOpen] = useState(false);

//   const selected =
//     THEME_OPTIONS.find((option) => option.value === theme) ?? {
//       value: 'system' as ThemePreference,
//       label: 'System',
//       icon: Monitor,
//     };

//   const SelectedIcon = selected.icon;

//   return (
//     <div className="relative">
//       <button
//         type="button"
//         onClick={() => setOpen((previous) => !previous)}
//         aria-label="Choose theme"
//         aria-expanded={open}
//         aria-haspopup="menu"
//         className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-500/50 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
//       >
//         <SelectedIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />

//         <span>{selected.label}</span>

//         <ChevronDown
//           className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''
//             }`}
//         />
//       </button>

//       {open && (
//         <>
//           <button
//             type="button"
//             aria-label="Close theme menu"
//             className="fixed inset-0 z-30 cursor-default"
//             onClick={() => setOpen(false)}
//           />

//           <div
//             role="menu"
//             aria-label="Theme options"
//             className="absolute right-0 top-full z-40 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
//           >
//             {THEME_OPTIONS.map((option) => {
//               const Icon = option.icon;
//               const active = theme === option.value;

//               return (
//                 <button
//                   key={option.value}
//                   type="button"
//                   role="menuitemradio"
//                   aria-checked={active}
//                   onClick={() => {
//                     setTheme(option.value);
//                     setOpen(false);
//                   }}
//                   className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active
//                       ? 'bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-400'
//                       : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
//                     }`}
//                 >
//                   <Icon className="h-4 w-4" />

//                   <span className="flex-1 text-left">
//                     {option.label}
//                   </span>

//                   {active && (
//                     <Check className="h-4 w-4" />
//                   )}
//                 </button>
//               );
//             })}
//           </div>
//         </>
//       )}
//     </div>
//   );
// }

// /* Persistent decorative WicketPulse branding */
// function AmbientPulse() {
//   return (
//     <div
//       aria-hidden="true"
//       className="pointer-events-none fixed right-4 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-3 xl:flex 2xl:right-8"
//     >
//       <div className="relative flex h-16 w-16 items-center justify-center">
//         <motion.div
//           animate={{
//             scale: [1, 1.45, 1.45],
//             opacity: [0.5, 0, 0],
//           }}
//           transition={{
//             duration: 3,
//             repeat: Infinity,
//             ease: 'easeOut',
//           }}
//           className="absolute inset-2 rounded-full border border-emerald-500"
//         />

//         <motion.div
//           animate={{
//             scale: [1, 1.25, 1.25],
//             opacity: [0.6, 0, 0],
//           }}
//           transition={{
//             duration: 3,
//             repeat: Infinity,
//             delay: 1,
//             ease: 'easeOut',
//           }}
//           className="absolute inset-2 rounded-full border border-emerald-500"
//         />

//         <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/30 bg-white shadow-lg shadow-emerald-500/10 dark:bg-slate-900">
//           <CircleDot className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
//         </div>
//       </div>

//       <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 px-3 py-3 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/90">
//         <motion.div
//           animate={{ opacity: [1, 0.4, 1] }}
//           transition={{ duration: 2, repeat: Infinity }}
//         >
//           <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
//         </motion.div>

//         <span className="text-[9px] font-bold tracking-[0.16em] text-slate-600 dark:text-slate-300">
//           WICKET
//         </span>

//         <span className="text-[9px] font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
//           PULSE
//         </span>

//         <div className="my-1 h-px w-7 bg-slate-200 dark:bg-slate-700" />

//         <div className="flex items-center gap-1.5">
//           <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
//           <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
//             LIVE
//           </span>
//         </div>
//       </div>

//       <motion.div
//         animate={{ y: [0, -4, 0] }}
//         transition={{ duration: 2.5, repeat: Infinity }}
//       >
//         <Zap className="h-4 w-4 text-emerald-500/60" />
//       </motion.div>
//     </div>
//   );
// }

// export function MainLayout() {
//   const { user, isAuthenticated, isAdmin, logout } = useAuth();
//   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

//   return (
//     <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">

//       {/* HEADER */}
//       <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90">
//         <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 xl:px-12">

//           {/* BRAND */}
//           <Link
//             to="/"
//             onClick={() => setMobileMenuOpen(false)}
//             className="flex shrink-0 items-center gap-2.5"
//           >
//             <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
//               <Activity className="h-5 w-5" />
//             </span>

//             <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
//               {BRAND.name}
//             </span>
//           </Link>

//           {/* DESKTOP NAVIGATION */}
//           <nav
//             className="hidden items-center gap-1 md:flex"
//             aria-label="Primary navigation"
//           >
//             {navItems.map((item) => (
//               <NavLink
//                 key={item.to}
//                 to={item.to}
//                 end={item.end}
//                 className={({ isActive }) =>
//                   `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
//                     ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
//                     : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'
//                   }`
//                 }
//               >
//                 {item.label}
//               </NavLink>
//             ))}

//             {isAdmin && (
//               <NavLink
//                 to="/admin/matches"
//                 className={({ isActive }) =>
//                   `inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
//                     ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
//                     : 'text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400'
//                   }`
//                 }
//               >
//                 <Shield className="h-3.5 w-3.5" />
//                 Admin
//               </NavLink>
//             )}
//           </nav>

//           {/* DESKTOP ACTIONS */}
//           <div className="hidden items-center gap-3 md:flex">
//             <ThemeSwitcher />

//             <NotificationSettingsBar />

//             <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />

//             {isAuthenticated && user ? (
//               <div className="flex items-center gap-2">
//                 <NavLink
//                   to="/profile"
//                   className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
//                 >
//                   {user.name} ·{' '}
//                   <span className="font-semibold text-emerald-600 dark:text-emerald-400">
//                     {user.role}
//                   </span>
//                 </NavLink>

//                 <button
//                   type="button"
//                   onClick={logout}
//                   className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
//                 >
//                   <LogOut className="h-3.5 w-3.5" />
//                   Logout
//                 </button>
//               </div>
//             ) : (
//               <div className="flex items-center gap-1">
//                 <NavLink
//                   to="/login"
//                   className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
//                 >
//                   Login
//                 </NavLink>

//                 <NavLink
//                   to="/signup"
//                   className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
//                 >
//                   Sign up
//                 </NavLink>
//               </div>
//             )}
//           </div>

//           {/* MOBILE CONTROLS */}
//           <div className="flex items-center gap-2 md:hidden">
//             <ThemeSwitcher />

//             <button
//               type="button"
//               onClick={() => setMobileMenuOpen((prev) => !prev)}
//               aria-label={
//                 mobileMenuOpen
//                   ? 'Close navigation menu'
//                   : 'Open navigation menu'
//               }
//               aria-expanded={mobileMenuOpen}
//               className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
//             >
//               {mobileMenuOpen ? (
//                 <X className="h-4 w-4" />
//               ) : (
//                 <Menu className="h-4 w-4" />
//               )}
//             </button>
//           </div>
//         </div>

//         {/* MOBILE DRAWER */}
//         {mobileMenuOpen && (
//           <nav
//             aria-label="Mobile navigation"
//             className="space-y-3 border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-950 md:hidden"
//           >
//             <div className="grid grid-cols-2 gap-2">
//               {navItems.map((item) => (
//                 <NavLink
//                   key={item.to}
//                   to={item.to}
//                   end={item.end}
//                   onClick={() => setMobileMenuOpen(false)}
//                   className={({ isActive }) =>
//                     `rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive
//                       ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
//                       : 'bg-slate-50 text-slate-700 dark:bg-slate-900 dark:text-slate-300'
//                     }`
//                   }
//                 >
//                   {item.label}
//                 </NavLink>
//               ))}

//               {isAdmin && (
//                 <NavLink
//                   to="/admin/matches"
//                   onClick={() => setMobileMenuOpen(false)}
//                   className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400"
//                 >
//                   <Shield className="h-4 w-4" />
//                   Admin
//                 </NavLink>
//               )}
//             </div>

//             <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
//               <div className="mb-3 flex items-center justify-between gap-2">
//                 <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
//                   Wicket Alerts
//                 </span>
//                 <NotificationSettingsBar />
//               </div>

//               {isAuthenticated && user ? (
//                 <div className="flex items-center justify-between gap-2">
//                   <NavLink
//                     to="/profile"
//                     onClick={() => setMobileMenuOpen(false)}
//                     className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
//                   >
//                     {user.name} ·{' '}
//                     <span className="text-emerald-600 dark:text-emerald-400">
//                       {user.role}
//                     </span>
//                   </NavLink>

//                   <button
//                     type="button"
//                     onClick={() => {
//                       logout();
//                       setMobileMenuOpen(false);
//                     }}
//                     className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
//                   >
//                     <LogOut className="h-3.5 w-3.5" />
//                     Logout
//                   </button>
//                 </div>
//               ) : (
//                 <div className="grid grid-cols-2 gap-2">
//                   <NavLink
//                     to="/login"
//                     onClick={() => setMobileMenuOpen(false)}
//                     className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
//                   >
//                     Login
//                   </NavLink>

//                   <NavLink
//                     to="/signup"
//                     onClick={() => setMobileMenuOpen(false)}
//                     className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm font-semibold text-white"
//                   >
//                     Sign up
//                   </NavLink>
//                 </div>
//               )}
//             </div>
//           </nav>
//         )}
//       </header>

//       {/* MAIN CONTENT */}
//       <main className="relative mx-auto w-full max-w-screen-2xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
//         <Outlet />
//       </main>

//       {/* PERSISTENT BRAND ANIMATION */}
//       <AmbientPulse />

//       {/* FOOTER */}
//       <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-950">
//         <div className="mx-auto flex w-full max-w-screen-2xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 lg:px-10 xl:px-12">
//           <span>
//             {BRAND.name} — {BRAND.tagline}
//           </span>

//           <span>{BRAND.phaseLabel}</span>
//         </div>
//       </footer>
//     </div>
//   );
// }




import { motion } from 'framer-motion';
import {
  Activity,
  Check,
  ChevronDown,
  CircleDot,
  Copyright,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Radio,
  Shield,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';

import { NotificationSettingsBar } from '../components/NotificationSettingsBar';
import { BRAND } from '../constants/appConfig';
import { useAuth } from '../context/AuthContext';
import {
  type ThemePreference,
  useTheme,
} from '../context/ThemeContext';

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
}

const navItems: readonly NavItem[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/matches', label: 'Matches' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/status', label: 'Status' },
];

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: typeof Moon;
}> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

/* Theme Switcher */
function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  const selected =
    THEME_OPTIONS.find((option) => option.value === theme) ?? {
      value: 'system' as ThemePreference,
      label: 'System',
      icon: Monitor,
    };

  const SelectedIcon = selected.icon;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label="Choose theme"
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-500/50 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <SelectedIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        <span>{selected.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''
            }`}
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close theme menu"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
          />

          <div
            role="menu"
            aria-label="Theme options"
            className="absolute right-0 top-full z-40 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = theme === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setTheme(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active
                      ? 'bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1 text-left">{option.label}</span>
                  {active && <Check className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* Persistent WicketPulse Animation */
function AmbientPulse() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed right-3 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-3 xl:flex 2xl:right-5"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.div
          animate={{
            scale: [1, 1.45, 1.45],
            opacity: [0.5, 0, 0],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: 'easeOut',
          }}
          className="absolute inset-2 rounded-full border border-emerald-500"
        />

        <motion.div
          animate={{
            scale: [1, 1.25, 1.25],
            opacity: [0.6, 0, 0],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            delay: 1,
            ease: 'easeOut',
          }}
          className="absolute inset-2 rounded-full border border-emerald-500"
        />

        <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-emerald-500/30 bg-white shadow-lg shadow-emerald-500/10 dark:bg-slate-900">
          <CircleDot className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 px-3 py-3 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/90">
        <motion.div
          animate={{ opacity: [1, 0.4, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        </motion.div>

        <span className="text-[9px] font-bold tracking-[0.16em] text-slate-600 dark:text-slate-300">
          WICKET
        </span>

        <span className="text-[9px] font-bold tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
          PULSE
        </span>

        <div className="my-1 h-px w-7 bg-slate-200 dark:bg-slate-700" />

        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
            LIVE
          </span>
        </div>
      </div>

      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 2.5, repeat: Infinity }}
      >
        <Zap className="h-4 w-4 text-emerald-500/60" />
      </motion.div>
    </div>
  );
}

/* Main Layout */
export function MainLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">

      {/* HEADER */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 xl:px-10">

          {/* BRAND */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center gap-2.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Activity className="h-5 w-5" />
            </span>

            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {BRAND.name}
            </span>
          </Link>

          {/* DESKTOP NAVIGATION */}
          <nav
            className="hidden shrink-0 items-center gap-1 md:flex"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {isAdmin && (
              <NavLink
                to="/admin/matches"
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400'
                  }`
                }
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </NavLink>
            )}
          </nav>

          {/* DESKTOP ACTIONS */}
          <div className="hidden shrink-0 items-center gap-2 2xl:flex">
            <ThemeSwitcher />

            {/* Keep notification controls on one horizontal line */}
            <div className="flex min-w-max shrink-0 flex-nowrap items-center whitespace-nowrap [&>*]:shrink-0 [&>*]:flex-nowrap">
              <NotificationSettingsBar />
            </div>

            <div className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            {isAuthenticated && user ? (
              <div className="flex shrink-0 items-center gap-2">
                <NavLink
                  to="/profile"
                  title={`${user.name} · ${user.role}`}
                  className="inline-flex max-w-[165px] shrink-0 items-center gap-1 overflow-hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {user.name}
                  </span>

                  <span className="shrink-0 text-slate-400">·</span>

                  <span className="shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                    {user.role}
                  </span>
                </NavLink>

                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1">
                <NavLink
                  to="/login"
                  className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
                >
                  Login
                </NavLink>

                <NavLink
                  to="/signup"
                  className="whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  Sign up
                </NavLink>
              </div>
            )}
          </div>

          {/* MOBILE / COMPACT CONTROLS */}
          <div className="flex shrink-0 items-center gap-2 2xl:hidden">
            <div className="hidden sm:block">
              <ThemeSwitcher />
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={
                mobileMenuOpen
                  ? 'Close navigation menu'
                  : 'Open navigation menu'
              }
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE DRAWER */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="space-y-3 border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-950 2xl:hidden"
          >
            <div className="mb-3 sm:hidden">
              <ThemeSwitcher />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-slate-50 text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {isAdmin && (
                <NavLink
                  to="/admin/matches"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400"
                >
                  <Shield className="h-4 w-4" />
                  Admin
                </NavLink>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Wicket Alerts
                </span>

                <div className="flex min-w-max flex-nowrap items-center whitespace-nowrap [&>*]:shrink-0">
                  <NotificationSettingsBar />
                </div>
              </div>

              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-2">
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    title={`${user.name} · ${user.role}`}
                    className="inline-flex max-w-[70%] items-center gap-1 overflow-hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {user.name}
                    </span>

                    <span className="shrink-0 text-slate-400">·</span>

                    <span className="shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                      {user.role}
                    </span>
                  </NavLink>

                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <NavLink
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Login
                  </NavLink>

                  <NavLink
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Sign up
                  </NavLink>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="relative mx-auto w-full max-w-[1380px] flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8 xl:px-10">
        <Outlet />
      </main>

      {/* PERSISTENT BRAND ANIMATION */}
      <AmbientPulse />

      {/* IMPROVED FOOTER */}
      <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto w-full max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8 xl:px-10">

          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">

            {/* BRAND */}
            <Link
              to="/"
              className="group flex items-center gap-3"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 transition group-hover:bg-emerald-500/15 dark:text-emerald-400">
                <Activity className="h-5 w-5" />
              </span>

              <span>
                <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  {BRAND.name}
                </span>

                <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                  {BRAND.tagline}
                </span>
              </span>
            </Link>

            {/* FOOTER BRAND MESSAGE */}
            <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>

              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Every Ball. Every Moment. Every Pulse.
              </span>
            </div>
          </div>

          {/* DIVIDER */}
          <div className="my-4 border-t border-slate-100 dark:border-slate-800" />

          {/* COPYRIGHT */}
          <div className="flex flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Copyright className="h-3 w-3" />
              {new Date().getFullYear()} {BRAND.name}. All rights reserved.
            </p>

            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Made for cricket fans.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

