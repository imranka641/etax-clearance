import React, { useState, useEffect } from 'react';
import { Dropdown } from 'react-bootstrap';

const languages = [
    { code: 'en', name: 'English', flag: '🇬🇧', native: 'English' },
    { code: 'am', name: 'Amharic', flag: '🇪🇹', native: 'አማርኛ' },
    { code: 'om', name: 'Afaan Oromo', flag: '🇪🇹', native: 'Afaan Oromoo' },
    { code: 'so', name: 'Somali', flag: '🇸🇴', native: 'Soomaali' },
    { code: 'ar', name: 'Arabic', flag: '🇸🇦', native: 'العربية' },
   // { code: 'ti', name: 'Tigrinya', flag: '🇪🇷', native: 'ትግርኛ' },
];

const CustomLanguageSwitcher = () => {
    const [currentLang, setCurrentLang] = useState('en');
    const [isGoogleTranslateLoaded, setIsGoogleTranslateLoaded] = useState(false);

    useEffect(() => {
        // Check if Google Translate is loaded
        const checkGoogleTranslate = setInterval(() => {
            if (window.google && window.google.translate) {
                setIsGoogleTranslateLoaded(true);
                clearInterval(checkGoogleTranslate);
            }
        }, 500);

        // Also check if the translate element exists
        const checkElement = setInterval(() => {
            const selectBox = document.querySelector('.goog-te-combo');
            if (selectBox) {
                setIsGoogleTranslateLoaded(true);
                clearInterval(checkElement);
            }
        }, 500);

        return () => {
            clearInterval(checkGoogleTranslate);
            clearInterval(checkElement);
        };
    }, []);

    const changeLanguage = (langCode) => {
        setCurrentLang(langCode);
        
        // Method 1: Try to use the Google Translate dropdown
        const selectBox = document.querySelector('.goog-te-combo');
        if (selectBox) {
            selectBox.value = langCode;
            selectBox.dispatchEvent(new Event('change'));
        } 
        // Method 2: Use the Google Translate API directly
        else if (window.google && window.google.translate) {
            const translateElement = document.getElementById('google_translate_element');
            if (translateElement) {
                // Force reload and set language
                translateElement.innerHTML = '';
                new window.google.translate.TranslateElement({
                    pageLanguage: 'en',
                    includedLanguages: langCode,
                    layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE,
                    autoDisplay: true
                }, 'google_translate_element');
            }
        }
        
        // Save preference
        localStorage.setItem('preferredLanguage', langCode);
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
                className="rounded-pill px-3"
            >
                <span style={{ fontSize: '16px' }}>{getCurrentLanguage().flag}</span>
                <span className="ms-2 d-none d-sm-inline">{getCurrentLanguage().native}</span>
            </Dropdown.Toggle>
            <Dropdown.Menu className="language-dropdown-menu">
                {languages.map(lang => (
                    <Dropdown.Item 
                        key={lang.code}
                        onClick={() => changeLanguage(lang.code)}
                        active={currentLang === lang.code}
                        className="d-flex align-items-center"
                    >
                        <span style={{ fontSize: '20px', marginRight: '10px' }}>{lang.flag}</span>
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

export default CustomLanguageSwitcher;