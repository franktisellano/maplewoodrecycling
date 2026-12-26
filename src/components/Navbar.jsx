import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { paintingUrl } from '../art/urls';
import { getSiteBrand } from '../utils/towns';
import PlaceSwitcher from './PlaceSwitcher';

function Navbar() {
    const brand = getSiteBrand();

    return (
        <header className="site-header">
            <Link className="wordmark" to="/" aria-label={brand.name}>
                <img src={paintingUrl('mark')} alt="" width="30" height="30" />
                <span className="wordmark-text">{brand.name}</span>
            </Link>
            <div className="header-center">
                <PlaceSwitcher variant="pill" />
            </div>
            <nav className="site-nav" aria-label="Main">
                <NavLink to="/" end>Schedule</NavLink>
                <NavLink to="/guidelines">Guidelines</NavLink>
                <NavLink to="/reminders">Reminders</NavLink>
            </nav>
        </header>
    );
}

export default Navbar;
