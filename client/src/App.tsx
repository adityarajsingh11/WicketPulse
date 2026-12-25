// import { BrowserRouter, Route, Routes } from 'react-router-dom';
// import { ProtectedRoute } from './components/ProtectedRoute';
// import { WicketAlertOverlay } from './components/WicketAlertOverlay';
// import { AuthProvider } from './context/AuthContext';
// import { NotificationProvider } from './context/NotificationContext';
// import { ThemeProvider } from './context/ThemeContext';
// import { MainLayout } from './layouts/MainLayout';
// import { AdminMatchesPage } from './pages/AdminMatchesPage';
// import { HomePage } from './pages/HomePage';
// import { LeaderboardPage } from './pages/LeaderboardPage';
// import { LoginPage } from './pages/LoginPage';
// import { MatchCentrePage } from './pages/MatchCentrePage';
// import { MatchesPage } from './pages/MatchesPage';
// import { NotFoundPage } from './pages/NotFoundPage';
// import { ProfilePage } from './pages/ProfilePage';
// import { SignupPage } from './pages/SignupPage';
// import { SystemStatusPage } from './pages/SystemStatusPage';

// export function App() {
//   return (
//     <ThemeProvider>
//       <NotificationProvider>
//         <AuthProvider>
//           <BrowserRouter>
//             <WicketAlertOverlay />
//             <Routes>
//             <Route element={<MainLayout />}>
//               <Route path="/" element={<HomePage />} />
//               <Route path="/matches" element={<MatchesPage />} />
//               <Route path="/matches/:id" element={<MatchCentrePage />} />
//               <Route path="/leaderboard" element={<LeaderboardPage />} />
//               <Route
//                 path="/profile"
//                 element={
//                   <ProtectedRoute>
//                     <ProfilePage />
//                   </ProtectedRoute>
//                 }
//               />
//               <Route path="/login" element={<LoginPage />} />
//               <Route path="/signup" element={<SignupPage />} />
//               <Route
//                 path="/admin/matches"
//                 element={
//                   <ProtectedRoute requiredRole="admin">
//                     <AdminMatchesPage />
//                   </ProtectedRoute>
//                 }
//               />
//               <Route path="/status" element={<SystemStatusPage />} />
//               <Route path="*" element={<NotFoundPage />} />
//             </Route>
//             </Routes>
//           </BrowserRouter>
//         </AuthProvider>
//       </NotificationProvider>
//     </ThemeProvider>
//   );
// }

// export default App;



import { BrowserRouter, Route, Routes } from 'react-router-dom';

import { ProtectedRoute } from './components/ProtectedRoute';
import { WicketAlertOverlay } from './components/WicketAlertOverlay';

import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ThemeProvider } from './context/ThemeContext';

import { MainLayout } from './layouts/MainLayout';

import { AdminMatchesPage } from './pages/AdminMatchesPage';
import { DevelopmentPage } from './pages/DevelopmentPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { MatchesPage } from './pages/MatchesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { SignupPage } from './pages/SignupPage';
import { SystemStatusPage } from './pages/SystemStatusPage';

export function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <AuthProvider>
          <BrowserRouter>
            <WicketAlertOverlay />

            <Routes>
              <Route element={<MainLayout />}>
                <Route path="/" element={<HomePage />} />

                {/* Development Journey */}
                <Route
                  path="/development"
                  element={<DevelopmentPage />}
                />

                <Route path="/matches" element={<MatchesPage />} />

                <Route
                  path="/matches/:id"
                  element={<MatchCentrePage />}
                />

                <Route
                  path="/leaderboard"
                  element={<LeaderboardPage />}
                />

                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />

                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />

                <Route
                  path="/admin/matches"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <AdminMatchesPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="/status" element={<SystemStatusPage />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}

export default App;
