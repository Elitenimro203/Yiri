import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ReveilGlobal from './components/yiri/ReveilGlobal';
import SynchroAppli from './components/yiri/SynchroAppli';
import LoginPage from './pages/LoginPage';
import TodayPage from './pages/TodayPage';
import ConstructionsPage from './pages/ConstructionsPage';
import ConstructionDetailPage from './pages/ConstructionDetailPage';
import TrajectoryPage from './pages/TrajectoryPage';
import ReflectionsPage from './pages/ReflectionsPage';
import ReflexionPage from './pages/ReflexionPage';
import ConcentrationPage from './pages/ConcentrationPage';
import RappelsPage from './pages/RappelsPage';
import VeilleePage from './pages/VeilleePage';
import RevientPage from './pages/RevientPage';
import SaisonPage from './pages/SaisonPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ReveilGlobal />
        <SynchroAppli />
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Routes cibles Yiri 2 (cahier des charges §30) */}
          {/* « / » mène à Aujourd'hui : un seul lieu, pour que la navigation le reconnaisse. */}
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route
            path="/today"
            element={
              <ProtectedRoute>
                <TodayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/constructions"
            element={
              <ProtectedRoute>
                <ConstructionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/constructions/:id"
            element={
              <ProtectedRoute>
                <ConstructionDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/trajectory"
            element={
              <ProtectedRoute>
                <TrajectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/saison/:id"
            element={
              <ProtectedRoute>
                <SaisonPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/revient"
            element={
              <ProtectedRoute>
                <RevientPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/veillee"
            element={
              <ProtectedRoute>
                <VeilleePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reflections"
            element={
              <ProtectedRoute>
                <ReflectionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/concentration"
            element={
              <ProtectedRoute>
                <ConcentrationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reflechir"
            element={
              <ProtectedRoute>
                <ReflexionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reminders"
            element={
              <ProtectedRoute>
                <RappelsPage />
              </ProtectedRoute>
            }
          />

          {/*
            Anciennes routes conservées en redirection pendant la migration
            (cahier des charges §30) — pour ne pas casser un lien ou un
            favori existant (ex. écran d'accueil iOS pointant vers /culture).
          */}
          <Route path="/culture" element={<Navigate to="/constructions" replace />} />
          <Route path="/progression" element={<Navigate to="/trajectory" replace />} />
          <Route path="/revue" element={<Navigate to="/reflections" replace />} />
          <Route path="/rappels" element={<Navigate to="/reminders" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
