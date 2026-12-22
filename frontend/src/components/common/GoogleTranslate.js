import React, { useEffect, useState } from 'react';

const GoogleTranslate = () => {
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        // Check if Google Translate is loaded
        const checkTranslate = setInterval(() => {
            if (window.google && window.google.translate) {
                setIsLoaded(true);
                clearInterval(checkTranslate);
            }
        }, 500);
        
        return () => clearInterval(checkTranslate);
    }, []);

    // Force reload of Google Translate element
    const reloadTranslate = () => {
        if (window.google && window.google.translate) {
            const element = document.getElementById('google_translate_element');
            if (element) {
                element.innerHTML = '';
                window.google.translate.TranslateElement(
                    {
                        pageLanguage: 'en',
                        includedLanguages: 'am,om,so,en,ar',
                        layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE,
                        autoDisplay: false
                    },
                    'google_translate_element'
                );
            }
        }
    };

    return (
        <div className="google-translate-container">
            <div id="google_translate_element"></div>
        </div>
    );
};

export default GoogleTranslate;