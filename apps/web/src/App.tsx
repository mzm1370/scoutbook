import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@scoutbook/ui/components/sonner';
import { AbilityProvider } from '@web/auth/AbilityContext';
import { AuthProvider } from '@web/auth/AuthContext';
import { ProtectedRoute } from '@web/auth/ProtectedRoute';
import { DashboardLayout } from '@web/layouts/DashboardLayout';
import { ProjectProvider } from '@web/projects/ProjectContext';
import { DashboardPage } from '@web/pages/DashboardPage';
import { AmbiguityTrackingPage } from '@web/pages/AmbiguityTrackingPage';
import { DecisionsNeededPage } from '@web/pages/DecisionsNeededPage';
import { DependencyGraphPage } from '@web/pages/DependencyGraphPage';
import { FeatureDetailPage } from '@web/pages/FeatureDetailPage';
import { FeaturesPage } from '@web/pages/FeaturesPage';
import { KanbanBoardPage } from '@web/pages/KanbanBoardPage';
import { LifecyclePage } from '@web/pages/LifecyclePage';
import { LoginPage } from '@web/pages/LoginPage';
import { NewFeaturePage } from '@web/pages/NewFeaturePage';
import { AiSettingsPage } from '@web/pages/AiSettingsPage';
import { ProjectImportPage } from '@web/pages/ProjectImportPage';
import { RegisterPage } from '@web/pages/RegisterPage';
import { SettingsPage } from '@web/pages/SettingsPage';
import { TestInventoryPage } from '@web/pages/TestInventoryPage';
import { UsersPage } from '@web/pages/UsersPage';

export default function App() {
  return (
    <AuthProvider>
      <AbilityProvider>
        <ProjectProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/features" element={<FeaturesPage />} />
                  <Route path="/features/new" element={<NewFeaturePage />} />
                  <Route path="/features/:id" element={<FeatureDetailPage />} />
                  <Route path="/board" element={<KanbanBoardPage />} />
                  <Route path="/lifecycle" element={<LifecyclePage />} />
                  <Route path="/graph" element={<DependencyGraphPage />} />
                  <Route path="/decisions" element={<DecisionsNeededPage />} />
                  <Route path="/ambiguity" element={<AmbiguityTrackingPage />} />
                  <Route path="/inventory" element={<TestInventoryPage />} />
                  <Route path="/import" element={<ProjectImportPage />} />
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/ai" element={<AiSettingsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
        </ProjectProvider>
      </AbilityProvider>
    </AuthProvider>
  );
}
