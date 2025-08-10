// Configuration file for API keys
// Replace these with your actual API keys

const CONFIG = {
    // OpenWeatherMap API key for weather data
    // Get your free API key from: https://openweathermap.org/api
    WEATHER_API_KEY: '99221f6036acc369045f509ee9bfa2c5',
    
    // Google Gemini API key for AI chatbot
    // Get your free API key from: https://makersuite.google.com/app/apikey
    GEMINI_API_KEY: 'AIzaSyBQq2kl-llragFDJ9XfNGGTpA7849KLJ-8',
    
    // API URLs
    WEATHER_API_URL: 'https://api.openweathermap.org/data/2.5/weather',
    GEMINI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent'
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}
