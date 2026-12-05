import { createEffect, lazy, ParentComponent } from 'solid-js';
import { render } from 'solid-js/web';
import { Router, Route, Navigate, useLocation, useNavigate } from '@solidjs/router';
import { isLoggedIn } from '@/functional/utils';
import '@/index.css';

const SignupPage = lazy(() => import('@/admin/signup'));
const LoginPage = lazy(() => import('@/admin/login'));
const DashboardPage = lazy(() => import('@/admin/dashboard'));
const CreateOrganizationPage = lazy(() => import('@/admin/organizations/create'));
const MemberTapPage = lazy(() => import('@/user/index'));
const SignInPage = lazy(() => import('@/admin/organizations/signin'));
const CheckInDashboardPage = lazy(() => import('@/admin/check-in-dashboard'));
const CirculationPage = lazy(() => import('@/assets/index'));
const PrintQrPage = lazy(() => import('@/admin/print-qr'));
const HistoryPage = lazy(() => import('@/admin/history'));

const resolvePageMeta = (pathname: string): { title: string; description: string } => {
    const path = pathname.replace(/\/+$/, '') || '/';
    if (path === '/signup') {
        return {
            title: 'TRACIENT | Admin Sign Up',
            description: 'TRACIENT admin sign up page for creating new admin accounts',
        };
    }
    if (path === '/login' || path === '/') {
        return {
            title: 'TRACIENT | Login',
            description: 'TRACIENT login page',
        };
    }
    if (path === '/admin/dashboard') {
        return {
            title: 'TRACIENT | Dashboard',
            description: 'TRACIENT organization dashboard for managing members and assets',
        };
    }
    if (path === '/admin/organization/create') {
        return {
            title: 'TRACIENT | Create Organization',
            description: 'TRACIENT page for creating a new organization',
        };
    }
    if (path === '/admin/signin') {
        return {
            title: 'TRACIENT | QR Sign-In',
            description: 'TRACIENT QR code scanner for member sign-in and sign-out',
        };
    }
    if (path === '/admin/check-in-dashboard') {
        return {
            title: 'TRACIENT | Check-In',
            description: 'TRACIENT manual member check-in and check-out dashboard',
        };
    }
    if (path === '/admin/circulation') {
        return {
            title: 'TRACIENT | Circulation',
            description: 'TRACIENT asset check-out and check-in circulation page',
        };
    }
    if (path === '/admin/print-qr') {
        return {
            title: 'TRACIENT | Print QRs',
            description: 'TRACIENT QR code printing page for members and assets',
        };
    }
    if (path.startsWith('/admin/history/')) {
        return {
            title: 'TRACIENT | History',
            description: 'TRACIENT member sign-in and book checkout history',
        };
    }
    if (path.startsWith('/admin/member/')) {
        return {
            title: 'TRACIENT | Member Tap',
            description: 'TRACIENT member QR sign-in and sign-out page',
        };
    }
    return {
        title: 'TRACIENT',
        description: 'TRACIENT member and asset management',
    };
};

const AuthWrapper: ParentComponent = (props) => {
    const navigate = useNavigate();
    if (!isLoggedIn()) {
        navigate('/login', { replace: true });
        return <></>;
    }
    return <>{props.children}</>;
};

const AppRoot: ParentComponent = (props) => {
    const location = useLocation();

    createEffect(() => {
        const { title, description } = resolvePageMeta(location.pathname);
        document.title = title;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) {
            metaDesc.setAttribute('content', description);
        }
    });

    return (
        <div class="min-h-screen bg-bg text-text font-sans">
            {props.children}
        </div>
    );
};

export const mountApp = () =>
    render(
        () => (
            <Router root={AppRoot}>
                <Route path="/" component={() => <Navigate href="/login" />} />
                <Route path="/login" component={LoginPage} />
                <Route path="/signup" component={SignupPage} />
                <Route path="/admin" component={AuthWrapper}>
                    <Route path="/" component={() => <Navigate href="/admin/dashboard" />} />
                    <Route path="/dashboard" component={DashboardPage} />
                    <Route path="/organization/create" component={CreateOrganizationPage} />
                    <Route path="/member/:id" component={MemberTapPage} /> 
                    <Route path="/signin" component={SignInPage} />
                    <Route path="/check-in-dashboard" component={CheckInDashboardPage} />
                    <Route path="/circulation" component={CirculationPage} />
                    <Route path="/print-qr" component={PrintQrPage} />
                    <Route path="/history/:member_id" component={HistoryPage} />
                </Route>
            </Router>
        ),
        document.getElementById('app')!,
    );