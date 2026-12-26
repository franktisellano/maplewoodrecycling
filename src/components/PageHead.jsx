import React from 'react';
import Painting from './Painting';

// A page heading on a soft wash of sky. Compact mode fades the sky smoothly into paper with no treeline wall.
function PageHead({ title, action, children, wide = false, className = '' }) {
    return (
        <div className={`page-head sub-head ${className}`.trim()}>
            <Painting name="sky" className="hero-sky sky-fade" />
            <div className={`page-head-inner${wide ? ' wide' : ''}`}>
                {(title || action) && (
                    <div className="sub-head-top">
                        {title && <h1>{title}</h1>}
                        {action}
                    </div>
                )}
                {children}
            </div>
        </div>
    );
}

export default PageHead;
