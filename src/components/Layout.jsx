import React, { useEffect, useLayoutEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { TownZoneProvider } from '../utils/useZone';
import { getSiteBrand } from '../utils/towns';

// Opening a page by link starts it at the top, as a normal page load would. Back and forward
// (POP) are left alone so the browser returns you to where you were.
function useScrollToTopOnNavigate() {
    const { pathname, hash } = useLocation();
    const navigationType = useNavigationType();
    useLayoutEffect(() => {
        if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0);
    }, [pathname, hash, navigationType]);
}

function Layout() {
    useScrollToTopOnNavigate();

    useEffect(() => {
        document.title = getSiteBrand().name;
    }, []);

    return (
        <TownZoneProvider>
            <a className="skip" href="#main">Skip to content</a>
            <Navbar />
            <main id="main">
                <Outlet />
            </main>
            <Footer />
        </TownZoneProvider>
    );
}

export default Layout;
