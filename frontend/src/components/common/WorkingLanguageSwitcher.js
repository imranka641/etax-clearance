import React, { useState, useEffect } from 'react';
import { Dropdown } from 'react-bootstrap';

const languages = [
    { code: 'en', name: 'English', flag: '🇬🇧', native: 'English', url: '' },
    { code: 'am', name: 'Amharic', flag: '🇪🇹', native: 'አማርኛ', url: 'https://translate.google.com/translate?sl=en&tl=am&u=' },
    { code: 'om', name: 'Afaan Oromo', flag: '🇪🇹', native: 'Afaan Oromoo', url: 'https://translate.google.com/translate?sl=en&tl=om&u=' },
    { code: 'so', name: 'Somali', flag: '🇸🇴', native: 'Soomaali', url: 'https://translate.google.com/translate?sl=en&tl=so&u=' },
    { code: 'ar', name: 'Arabic', flag: '🇸🇦', native: 'العربية', url: 'https://translate.google.com/translate?sl=en&tl=ar&u=' },
    { code: 'ti', name: 'Tigrinya', flag: '🇪🇷', native: 'ትግርኛ', url: 'https://translate.google.com/translate?sl=en&tl=ti&u=' },
];

const WorkingLanguageSwitcher = () => {
    const [currentLang, setCurrentLang] = useState('en');
    const [isTranslating, setIsTranslating] = useState(false);

    useEffect(() => {
        // Check for saved language preference
        const savedLang = localStorage.getItem('preferredLanguage');
        if (savedLang && savedLang !== 'en') {
            setCurrentLang(savedLang);
            // Don't auto-translate on load - let user choose
        }
        
        // Check if we're on a translated page
        const urlParams = new URLSearchParams(window.location.search);
        const lang = urlParams.get('lang');
        if (lang && lang !== 'en') {
            setCurrentLang(lang);
        }
    }, []);

    const changeLanguage = (langCode) => {
        if (langCode === currentLang && !isTranslating) return;
        
        setIsTranslating(true);
        setCurrentLang(langCode);
        localStorage.setItem('preferredLanguage', langCode);
        
        if (langCode === 'en') {
            // Go back to original page
            const currentUrl = window.location.href;
            const baseUrl = currentUrl.split('?')[0];
            window.location.href = baseUrl;
            return;
        }
        
        // Get the language object
        const lang = languages.find(l => l.code === langCode);
        if (lang && lang.url) {
            const currentUrl = window.location.href;
            const translatedUrl = lang.url + encodeURIComponent(currentUrl);
            
            // Show loading notification
            showNotification(`Translating to ${lang.native}...`);
            
            // Redirect to Google Translate
            window.location.href = translatedUrl;
        }
        
        setIsTranslating(false);
    };

    const showNotification = (message) => {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.position = 'fixed';
        toast.style.bottom = '20px';
        toast.style.right = '20px';
        toast.style.backgroundColor = '#078930';
        toast.style.color = 'white';
        toast.style.padding = '12px 24px';
        toast.style.borderRadius = '8px';
        toast.style.zIndex = '9999';
        toast.style.fontSize = '14px';
        toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        document.body.appendChild(toast);
        
        setTimeout(() => toast.remove(), 2000);
    };

    const getCurrentLanguage = () => {
        const lang = languages.find(l => l.code === currentLang);
        return lang || languages[0];
    };

    return (
        <Dropdown align="end" className="custom-language-switcher">
            <Dropdown.Toggle 
                variant="outline-light" 
                size="sm" 
                id="language-dropdown"
                className="rounded-pill px-3 py-2"
                disabled={isTranslating}
            >
                <span style={{ fontSize: '16px', marginRight: '6px' }}>{getCurrentLanguage().flag}</span>
                <span className="d-none d-sm-inline">{getCurrentLanguage().native}</span>
                {isTranslating && (
                    <span className="ms-1 small spinner-border spinner-border-sm" role="status"></span>
                )}
            </Dropdown.Toggle>
            <Dropdown.Menu className="language-dropdown-menu">
                {languages.map(lang => (
                    <Dropdown.Item 
                        key={lang.code}
                        onClick={() => changeLanguage(lang.code)}
                        active={currentLang === lang.code}
                        className="d-flex align-items-center py-2"
                    >
                        <span style={{ fontSize: '20px', marginRight: '12px' }}>{lang.flag}</span>
                        <div>
                            <div className="fw-bold">{lang.native}</div>
                            <small className="text-muted">{lang.name}</small>
                        </div>
                    </Dropdown.Item>
                ))}
            </Dropdown.Menu>
        </Dropdown>
    );
};

export default WorkingLanguageSwitcher;