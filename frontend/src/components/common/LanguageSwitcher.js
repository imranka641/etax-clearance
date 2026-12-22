import React, { useState } from 'react';
import { NavDropdown } from 'react-bootstrap';

const languages = [
    { code: 'en', name: 'English', flag: '🇬🇧', googleCode: 'en' },
    { code: 'am', name: 'አማርኛ', flag: '🇪🇹', googleCode: 'am' },
    { code: 'om', name: 'Afaan Oromoo', flag: '🇪🇹', googleCode: 'om' },
    { code: 'so', name: 'Soomaali', flag: '🇸🇴', googleCode: 'so' },
    { code: 'ar', name: 'العربية', flag: '🇸🇦', googleCode: 'ar' },
    //{ code: 'ti', name: 'ትግርኛ', flag: '🇪🇷', googleCode: 'ti' }
];

const LanguageSwitcher = () => {
    const [currentLang, setCurrentLang] = useState('en');

    const changeLanguage = (langCode, googleCode) => {
        setCurrentLang(langCode);
        
        // Try to use Google Translate if available
        const tryGoogleTranslate = () => {
            const googleTranslateElement = document.querySelector('.goog-te-gadget-simple');
            if (googleTranslateElement) {
                // Click to open dropdown
                googleTranslateElement.click();
                
                // Wait for dropdown to appear and select language
                setTimeout(() => {
                    const langOptions = document.querySelectorAll('.goog-te-menu2-item');
                    for (let i = 0; i < langOptions.length; i++) {
                        const option = langOptions[i];
                        if (option.textContent.includes(googleCode) || 
                            option.getAttribute('data-lang') === googleCode) {
                            option.click();
                            break;
                        }
                    }
                }, 500);
            } else {
                console.warn('Google Translate not available');
                // Fallback: Open a new tab with Google Translate
                const url = `https://translate.google.com/translate?hl=${googleCode}&sl=en&tl=${googleCode}&u=${encodeURIComponent(window.location.href)}`;
                window.open(url, '_blank');
            }
        };
        
        tryGoogleTranslate();
    };

    // Get current language display
    const currentLangDisplay = languages.find(l => l.code === currentLang) || languages[0];

    return (
        <NavDropdown 
            title={`🌐 ${currentLangDisplay.flag} ${currentLangDisplay.name}`} 
            id="language-switcher-dropdown"
            className="text-white"
        >
            {languages.map(lang => (
                <NavDropdown.Item 
                    key={lang.code}
                    onClick={() => changeLanguage(lang.code, lang.googleCode)}
                    active={currentLang === lang.code}
                >
                    {lang.flag} {lang.name}
                </NavDropdown.Item>
            ))}
        </NavDropdown>
    );
};

export default LanguageSwitcher;