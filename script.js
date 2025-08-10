// Weather App JavaScript
class WeatherApp {
    constructor() {
        // Use config file for API keys if available, otherwise fallback to hardcoded values
        this.apiKey = typeof CONFIG !== 'undefined' ? CONFIG.WEATHER_API_KEY : '99221f6036acc369045f509ee9bfa2c5';
        this.apiUrl = typeof CONFIG !== 'undefined' ? CONFIG.WEATHER_API_URL : 'https://api.openweathermap.org/data/2.5/weather';
        this.geocodingApiUrl = 'https://api.openweathermap.org/geo/1.0/direct';
        this.geminiApiKey = typeof CONFIG !== 'undefined' ? CONFIG.GEMINI_API_KEY : 'AIzaSyBQq2kl-llragFDJ9XfNGGTpA7849KLJ-8';
        this.geminiApiUrl = typeof CONFIG !== 'undefined' ? CONFIG.GEMINI_API_URL : 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
        this.currentWeatherData = null;
        this.currentVideoSrc = '';
        this.searchTimeout = null;
        this.currentSuggestionIndex = -1;
        this.suggestions = [];

        // Location suggestions system
        this.locationKeywords = this.initializeLocationKeywords();
        this.recentSearches = this.loadRecentSearches();
        this.popularLocations = this.initializePopularLocations();

        this.init();
    }

    init() {
        this.bindEvents();
        this.initChatbot();
        this.preloadCommonVideos();
        // Automatically get user location on page load
        this.getCurrentLocationWeather();
    }

    // Preload common weather videos for better performance
    preloadCommonVideos() {
        const commonWeatherTypes = ['clear', 'clouds', 'rain'];
        commonWeatherTypes.forEach(weather => {
            const sources = this.getVideoSources(weather);
            if (sources && sources.length > 0) {
                const video = document.createElement('video');
                video.preload = 'metadata';
                video.muted = true;
                video.src = sources[0]; // Preload first source only
                console.log(`🔄 Preloading ${weather} video: ${sources[0]}`);
            }
        });
    }

    bindEvents() {
        const searchBtn = document.getElementById('searchBtn');
        const locationBtn = document.getElementById('locationBtn');
        const cityInput = document.getElementById('cityInput');
        const suggestionsDropdown = document.getElementById('suggestions');

        searchBtn.addEventListener('click', () => this.searchWeather());
        locationBtn.addEventListener('click', () => this.getCurrentLocationWeather());

        cityInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (this.currentSuggestionIndex >= 0 && this.suggestions.length > 0) {
                    this.selectSuggestion(this.suggestions[this.currentSuggestionIndex]);
                } else {
                    this.searchWeather();
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.navigateSuggestions(1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.navigateSuggestions(-1);
            } else if (e.key === 'Escape') {
                this.hideSuggestions();
            }
        });

        cityInput.addEventListener('input', (e) => {
            this.handleSearchInput(e.target.value);
        });

        cityInput.addEventListener('focus', () => {
            const value = cityInput.value.trim();
            if (value.length >= 2) {
                this.handleSearchInput(value);
            } else if (value.length === 0) {
                // Show popular locations and recent searches when focused with empty input
                this.showPopularSuggestions();
            }
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-box')) {
                this.hideSuggestions();
            }
        });
    }

    async getCurrentLocationWeather() {
        if (!navigator.geolocation) {
            this.showError('Geolocation is not supported by this browser.');
            return;
        }

        this.showLoading();

        const options = {
            enableHighAccuracy: true,
            timeout: 5000, // Reduced timeout for faster response
            maximumAge: 60000 // 1 minute cache
        };

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                console.log(`Location found: ${latitude}, ${longitude}`);
                await this.fetchWeatherByCoords(latitude, longitude);
            },
            async (error) => {
                console.error('GPS Geolocation error:', error);

                // Try IP-based geolocation as fallback
                try {
                    await this.getLocationByIP();
                } catch (ipError) {
                    this.hideLoading();
                    let errorMessage = 'Unable to retrieve your location. ';

                    switch(error.code) {
                        case error.PERMISSION_DENIED:
                            errorMessage += 'Location access denied by user.';
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMessage += 'Location information is unavailable.';
                            break;
                        case error.TIMEOUT:
                            errorMessage += 'Location request timed out.';
                            break;
                        default:
                            errorMessage += 'An unknown error occurred.';
                            break;
                    }

                    this.showError(errorMessage + ' Please search for a city manually.');
                }
            },
            options
        );
    }

    async searchWeather() {
        const cityInput = document.getElementById('cityInput');
        const city = cityInput.value.trim();

        if (!city) {
            this.showError('Please enter a city name.');
            return;
        }

        this.showLoading();
        await this.fetchWeatherByCity(city);
    }

    // Fallback to IP-based geolocation
    async getLocationByIP() {
        try {
            console.log('Attempting IP-based geolocation');
            const response = await fetch('https://ipapi.co/json/');

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('IP geolocation data:', data);

            if (data.latitude && data.longitude) {
                await this.fetchWeatherByCoords(data.latitude, data.longitude);
                return true;
            } else if (data.city) {
                await this.fetchWeatherByCity(data.city);
                return true;
            } else {
                throw new Error('No location data in IP response');
            }
        } catch (error) {
            console.error('IP geolocation error:', error);
            throw error;
        }
    }

    async fetchWeatherByCity(city) {
        try {
            const url = `${this.apiUrl}?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;
            console.log('Fetching weather from:', url);

            const response = await fetch(url);

            if (!response.ok) {
                if (response.status === 404) {
                    throw new Error('City not found. Please check the spelling and try again.');
                }
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('Weather data received:', data);

            // Transform the API response to match our display format
            const transformedData = this.transformWeatherData(data);
            this.displayWeather(transformedData);

        } catch (error) {
            console.error('Error fetching weather by city:', error);
            this.hideLoading();
            this.showError(error.message || 'Unable to fetch weather data. Please try again.');
        }
    }

    async fetchWeatherByCoords(lat, lon) {
        try {
            const url = `${this.apiUrl}?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
            console.log('Fetching weather from:', url);

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('Weather data received:', data);

            // Transform the API response to match our display format
            const transformedData = this.transformWeatherData(data);
            this.displayWeather(transformedData);

        } catch (error) {
            console.error('Error fetching weather by coordinates:', error);
            this.hideLoading();
            this.showError('Unable to fetch weather data for your location. Please try again or search for a city manually.');
        }
    }

    // Location suggestions functionality
    handleSearchInput(query) {
        const trimmedQuery = query.trim();

        // Clear previous timeout
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }

        if (trimmedQuery.length < 2) {
            this.hideSuggestions();
            return;
        }

        // Debounce the search to avoid too many API calls
        this.searchTimeout = setTimeout(() => {
            this.fetchLocationSuggestions(trimmedQuery);
        }, 300);
    }

    async fetchLocationSuggestions(query) {
        try {
            this.showSuggestionsLoading();

            // Get keyword-based suggestions first (instant)
            const keywordSuggestions = this.getKeywordSuggestions(query);

            // If we have good keyword matches, show them immediately
            if (keywordSuggestions.length > 0) {
                this.suggestions = keywordSuggestions;
                this.displaySuggestions(keywordSuggestions);

                // Still fetch API results in background for more comprehensive results
                this.fetchApiSuggestionsInBackground(query);
            } else {
                // No keyword matches, fetch from API
                await this.fetchApiSuggestions(query);
            }

        } catch (error) {
            console.error('Error fetching location suggestions:', error);
            this.hideSuggestions();
        }
    }

    getKeywordSuggestions(query) {
        const suggestions = [];
        const queryLower = query.toLowerCase().trim();

        // Search in popular locations
        const popularMatches = this.popularLocations.filter(location =>
            location.name.toLowerCase().includes(queryLower) ||
            location.country.toLowerCase().includes(queryLower) ||
            (location.state && location.state.toLowerCase().includes(queryLower)) ||
            location.keywords.some(keyword => keyword.toLowerCase().includes(queryLower))
        );

        // Search in recent searches
        const recentMatches = this.recentSearches.filter(location =>
            location.name.toLowerCase().includes(queryLower) ||
            location.displayName.toLowerCase().includes(queryLower)
        );

        // Search in location keywords database
        const keywordMatches = this.locationKeywords.filter(location =>
            location.name.toLowerCase().includes(queryLower) ||
            location.country.toLowerCase().includes(queryLower) ||
            (location.state && location.state.toLowerCase().includes(queryLower)) ||
            location.keywords.some(keyword => keyword.toLowerCase().includes(queryLower))
        );

        // Combine and prioritize results
        // 1. Recent searches (highest priority)
        recentMatches.forEach(match => {
            suggestions.push({
                ...match,
                priority: 3,
                source: 'recent',
                icon: '🕒'
            });
        });

        // 2. Popular locations
        popularMatches.forEach(match => {
            if (!suggestions.find(s => s.name === match.name && s.country === match.country)) {
                suggestions.push({
                    ...match,
                    priority: 2,
                    source: 'popular',
                    icon: '⭐'
                });
            }
        });

        // 3. Keyword matches
        keywordMatches.forEach(match => {
            if (!suggestions.find(s => s.name === match.name && s.country === match.country)) {
                suggestions.push({
                    ...match,
                    priority: 1,
                    source: 'keyword',
                    icon: '📍'
                });
            }
        });

        // Sort by priority and relevance
        return suggestions
            .sort((a, b) => {
                // First by priority
                if (a.priority !== b.priority) return b.priority - a.priority;

                // Then by exact match
                const aExact = a.name.toLowerCase().startsWith(queryLower);
                const bExact = b.name.toLowerCase().startsWith(queryLower);
                if (aExact !== bExact) return bExact ? 1 : -1;

                // Then alphabetically
                return a.name.localeCompare(b.name);
            })
            .slice(0, 5); // Limit to 5 suggestions
    }

    async fetchApiSuggestionsInBackground(query) {
        try {
            const apiSuggestions = await this.fetchApiSuggestions(query, false);

            // Merge with existing keyword suggestions
            const mergedSuggestions = [...this.suggestions];

            apiSuggestions.forEach(apiSugg => {
                // Only add if not already present
                if (!mergedSuggestions.find(s =>
                    s.name.toLowerCase() === apiSugg.name.toLowerCase() &&
                    s.country === apiSugg.country
                )) {
                    mergedSuggestions.push({
                        ...apiSugg,
                        source: 'api',
                        icon: '🌍'
                    });
                }
            });

            // Update suggestions if still relevant
            const currentQuery = document.getElementById('cityInput').value.trim();
            if (currentQuery.toLowerCase() === query.toLowerCase()) {
                this.suggestions = mergedSuggestions.slice(0, 6);
                this.displaySuggestions(this.suggestions);
            }
        } catch (error) {
            console.warn('Background API fetch failed:', error);
        }
    }

    async fetchApiSuggestions(query, showLoading = true) {
        if (showLoading) this.showSuggestionsLoading();

        const url = `${this.geocodingApiUrl}?q=${encodeURIComponent(query)}&limit=5&appid=${this.apiKey}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (showLoading) {
            this.suggestions = data;
            this.displaySuggestions(data);
        }

        return data;
    }

    showSuggestionsLoading() {
        const suggestionsDropdown = document.getElementById('suggestions');
        suggestionsDropdown.innerHTML = '<div class="suggestions-loading">🔍 Searching locations...</div>';
        suggestionsDropdown.classList.remove('hidden');
    }

    displaySuggestions(suggestions) {
        const suggestionsDropdown = document.getElementById('suggestions');

        if (suggestions.length === 0) {
            suggestionsDropdown.innerHTML = '<div class="suggestions-empty">No locations found</div>';
            suggestionsDropdown.classList.remove('hidden');
            return;
        }

        const suggestionsHTML = suggestions.map((suggestion, index) => {
            const country = suggestion.country || '';
            const state = suggestion.state ? `, ${suggestion.state}` : '';
            const details = `${country}${state}`;
            const icon = suggestion.icon || '📍';
            const sourceLabel = this.getSourceLabel(suggestion.source);

            return `
                <div class="suggestion-item" data-index="${index}">
                    <div class="suggestion-icon">${icon}</div>
                    <div class="suggestion-content">
                        <div class="suggestion-name">${suggestion.name}</div>
                        <div class="suggestion-details">${details}</div>
                        ${sourceLabel ? `<div class="suggestion-source">${sourceLabel}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        suggestionsDropdown.innerHTML = suggestionsHTML;
        suggestionsDropdown.classList.remove('hidden');

        // Add click event listeners to suggestion items
        const suggestionItems = suggestionsDropdown.querySelectorAll('.suggestion-item');
        suggestionItems.forEach((item, index) => {
            item.addEventListener('click', () => {
                this.selectSuggestion(suggestions[index]);
            });
        });

        this.currentSuggestionIndex = -1;
    }

    getSourceLabel(source) {
        const labels = {
            'recent': 'Recent',
            'popular': 'Popular',
            'keyword': '',
            'api': ''
        };
        return labels[source] || '';
    }

    navigateSuggestions(direction) {
        const suggestionItems = document.querySelectorAll('.suggestion-item');
        if (suggestionItems.length === 0) return;

        // Remove previous highlight
        if (this.currentSuggestionIndex >= 0) {
            suggestionItems[this.currentSuggestionIndex].classList.remove('highlighted');
        }

        // Update index
        this.currentSuggestionIndex += direction;

        if (this.currentSuggestionIndex < 0) {
            this.currentSuggestionIndex = suggestionItems.length - 1;
        } else if (this.currentSuggestionIndex >= suggestionItems.length) {
            this.currentSuggestionIndex = 0;
        }

        // Add new highlight
        suggestionItems[this.currentSuggestionIndex].classList.add('highlighted');

        // Scroll into view if needed
        suggestionItems[this.currentSuggestionIndex].scrollIntoView({
            block: 'nearest'
        });
    }

    selectSuggestion(suggestion) {
        const cityInput = document.getElementById('cityInput');
        const displayName = suggestion.state ?
            `${suggestion.name}, ${suggestion.state}, ${suggestion.country}` :
            `${suggestion.name}, ${suggestion.country}`;

        cityInput.value = displayName;
        this.hideSuggestions();

        // Save to recent searches
        this.saveRecentSearch({
            ...suggestion,
            displayName: displayName
        });

        // Fetch weather for the selected location using coordinates for better accuracy
        this.fetchWeatherByCoords(suggestion.lat, suggestion.lon);
    }

    hideSuggestions() {
        const suggestionsDropdown = document.getElementById('suggestions');
        suggestionsDropdown.classList.add('hidden');
        this.currentSuggestionIndex = -1;
        this.suggestions = [];
    }

    showPopularSuggestions() {
        const suggestions = [];

        // Add recent searches first (if any)
        this.recentSearches.slice(0, 3).forEach(recent => {
            suggestions.push({
                ...recent,
                source: 'recent',
                icon: '🕒'
            });
        });

        // Add popular locations
        const remainingSlots = 6 - suggestions.length;
        this.popularLocations.slice(0, remainingSlots).forEach(popular => {
            suggestions.push({
                ...popular,
                source: 'popular',
                icon: '⭐'
            });
        });

        if (suggestions.length > 0) {
            this.suggestions = suggestions;
            this.displaySuggestions(suggestions);
        }
    }

    // Transform OpenWeatherMap API response to our format
    transformWeatherData(apiData) {
        return {
            name: apiData.name,
            main: {
                temp: Math.round(apiData.main.temp),
                feels_like: Math.round(apiData.main.feels_like),
                humidity: apiData.main.humidity,
                pressure: apiData.main.pressure
            },
            weather: [{
                main: apiData.weather[0].main,
                description: apiData.weather[0].description,
                icon: this.getWeatherIcon(apiData.weather[0].main)
            }],
            wind: {
                speed: Math.round(apiData.wind.speed * 3.6) // Convert m/s to km/h
            },
            visibility: apiData.visibility ? Math.round(apiData.visibility / 1000) : 10, // Convert m to km
            sys: {
                sunrise: apiData.sys.sunrise * 1000, // Convert to milliseconds
                sunset: apiData.sys.sunset * 1000   // Convert to milliseconds
            }
        };
    }

    // Mock data for demonstration - fallback if API fails
    getMockWeatherData(location) {
        const weatherConditions = [
            { main: 'Clear', description: 'clear sky', icon: '☀️', temp: 25 },
            { main: 'Clouds', description: 'few clouds', icon: '⛅', temp: 22 },
            { main: 'Rain', description: 'light rain', icon: '🌧️', temp: 18 },
            { main: 'Snow', description: 'light snow', icon: '❄️', temp: -2 },
            { main: 'Thunderstorm', description: 'thunderstorm', icon: '⛈️', temp: 20 }
        ];

        const randomWeather = weatherConditions[Math.floor(Math.random() * weatherConditions.length)];

        return {
            name: location,
            main: {
                temp: randomWeather.temp,
                feels_like: randomWeather.temp + 3,
                humidity: Math.floor(Math.random() * 40) + 40,
                pressure: Math.floor(Math.random() * 50) + 1000
            },
            weather: [{
                main: randomWeather.main,
                description: randomWeather.description,
                icon: randomWeather.icon
            }],
            wind: {
                speed: Math.floor(Math.random() * 20) + 5
            },
            visibility: Math.floor(Math.random() * 5) + 8,
            sys: {
                sunrise: new Date().setHours(6, 30, 0),
                sunset: new Date().setHours(19, 45, 0)
            }
        };
    }

    displayWeather(data) {
        this.hideLoading();
        this.hideError();

        // Store current weather data for chatbot
        this.currentWeatherData = data;

        // Update video background based on weather
        this.updateVideoBackground(data.weather[0].main);

        // Update main weather info
        document.getElementById('cityName').textContent = data.name;
        document.getElementById('currentDate').textContent = this.formatDate(new Date());
        document.getElementById('weatherIcon').textContent = data.weather[0].icon;
        document.getElementById('temperature').textContent = `${Math.round(data.main.temp)}°`;
        document.getElementById('weatherDescription').textContent = data.weather[0].description;
        document.getElementById('feelsLike').textContent = `Feels like ${Math.round(data.main.feels_like)}°C`;

        // Update weather details
        document.getElementById('windSpeed').textContent = `${data.wind.speed} km/h`;
        document.getElementById('humidity').textContent = `${data.main.humidity}%`;
        document.getElementById('visibility').textContent = `${data.visibility} km`;
        document.getElementById('pressure').textContent = `${data.main.pressure} hPa`;
        document.getElementById('sunrise').textContent = this.formatTime(new Date(data.sys.sunrise));
        document.getElementById('sunset').textContent = this.formatTime(new Date(data.sys.sunset));

        // Show weather container
        document.getElementById('weatherContainer').classList.remove('hidden');
    }

    showLoading() {
        document.getElementById('loadingSpinner').classList.remove('hidden');
        document.getElementById('weatherContainer').classList.add('hidden');
        document.getElementById('errorMessage').classList.add('hidden');
    }

    hideLoading() {
        document.getElementById('loadingSpinner').classList.add('hidden');
    }

    showError(message) {
        document.getElementById('errorMessage').querySelector('p').textContent = `❌ ${message}`;
        document.getElementById('errorMessage').classList.remove('hidden');
        document.getElementById('weatherContainer').classList.add('hidden');
        this.hideLoading();
    }

    hideError() {
        document.getElementById('errorMessage').classList.add('hidden');
    }

    formatDate(date) {
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        return date.toLocaleDateString('en-US', options);
    }

    formatTime(date) {
        return date.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true 
        });
    }

    getWeatherIcon(weatherMain) {
        const iconMap = {
            'Clear': '☀️',
            'Clouds': '⛅',
            'Rain': '🌧️',
            'Drizzle': '🌦️',
            'Thunderstorm': '⛈️',
            'Snow': '❄️',
            'Mist': '🌫️',
            'Fog': '🌫️',
            'Haze': '🌫️'
        };
        return iconMap[weatherMain] || '🌤️';
    }

    // Video background management
    updateVideoBackground(weatherCondition) {
        const videoElement = document.getElementById('weatherVideo');
        const overlay = document.querySelector('.video-overlay');

        if (!videoElement || !overlay) return;

        const videoSources = this.getVideoSources(weatherCondition);
        const overlayClass = this.getOverlayClass(weatherCondition);

        // Update overlay class
        overlay.className = `video-overlay ${overlayClass}`;

        // Try to load video from multiple sources
        this.loadVideoWithFallback(videoElement, videoSources);
    }

    getVideoSources(weatherCondition) {
        const condition = weatherCondition.toLowerCase();

        // Prioritize local videos first, then CDN fallbacks
        const videoMap = {
            'clear': [
                './videos/sunny.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4'
            ],
            'clouds': [
                './videos/cloudy.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_2mb.mp4'
            ],
            'rain': [
                './videos/rain.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_5mb.mp4'
            ],
            'drizzle': [
                './videos/drizzle.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
            ],
            'thunderstorm': [
                './videos/thunderstorm.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
            ],
            'snow': [
                './videos/snow.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
            ],
            'mist': [
                './videos/mist.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4'
            ],
            'fog': [
                './videos/fog.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4'
            ]
        };

        return videoMap[condition] || videoMap['clear'];
    }

    getOverlayClass(weatherCondition) {
        const condition = weatherCondition.toLowerCase();
        const overlayMap = {
            'clear': 'sunny',
            'clouds': 'cloudy',
            'rain': 'rainy',
            'drizzle': 'rainy',
            'thunderstorm': 'thunderstorm',
            'snow': 'snowy',
            'mist': 'misty',
            'fog': 'misty',
            'haze': 'misty'
        };

        return overlayMap[condition] || 'sunny';
    }

    async loadVideoWithFallback(videoElement, sources) {
        // If no sources, use gradient fallback
        if (!sources || sources.length === 0) {
            this.setGradientFallback(videoElement);
            return;
        }

        // If same video already playing, return
        if (sources[0] === this.currentVideoSrc) {
            return;
        }

        // Start with gradient fallback, then try to load video
        this.setGradientFallback(videoElement);

        // Try to load video sources with timeout
        for (let i = 0; i < sources.length; i++) {
            try {
                console.log(`Attempting to load video source ${i + 1}: ${sources[i]}`);
                await this.loadVideo(videoElement, sources[i]);
                this.currentVideoSrc = sources[i];
                console.log(`Successfully loaded video: ${sources[i]}`);
                return;
            } catch (error) {
                console.log(`Failed to load video source ${i + 1}:`, error.message);
                if (i === sources.length - 1) {
                    console.log('All video sources failed, keeping gradient fallback');
                }
            }
        }
    }

    loadVideo(videoElement, src) {
        return new Promise((resolve, reject) => {
            const tempVideo = document.createElement('video');
            tempVideo.muted = true;
            tempVideo.loop = true;
            tempVideo.preload = 'metadata';

            let timeoutId;

            const cleanup = () => {
                if (timeoutId) clearTimeout(timeoutId);
                tempVideo.onloadeddata = null;
                tempVideo.onerror = null;
                tempVideo.oncanplay = null;
            };

            tempVideo.oncanplay = () => {
                cleanup();
                videoElement.src = src;
                videoElement.load();
                videoElement.oncanplay = () => {
                    videoElement.classList.add('active');
                    console.log(`✅ Video loaded successfully: ${src}`);
                    resolve();
                };
            };

            tempVideo.onerror = (error) => {
                cleanup();
                console.log(`❌ Video load error: ${src}`, error);
                reject(new Error(`Failed to load video: ${src}`));
            };

            // Set timeout for loading
            timeoutId = setTimeout(() => {
                cleanup();
                console.log(`⏰ Video loading timeout: ${src}`);
                reject(new Error(`Video loading timeout: ${src}`));
            }, 8000); // Increased timeout for local files

            console.log(`🎬 Attempting to load video: ${src}`);
            tempVideo.src = src;
        });
    }

    setGradientFallback(videoElement) {
        // Remove video and show gradient background
        videoElement.classList.remove('active');

        // Set gradient based on current weather
        const overlay = document.querySelector('.video-overlay');
        if (overlay) {
            const currentClass = overlay.className.split(' ')[1];
            const gradients = {
                'sunny': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                'cloudy': 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                'rainy': 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                'thunderstorm': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                'snowy': 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
                'misty': 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)'
            };

            document.body.style.background = gradients[currentClass] || gradients['sunny'];
        }
    }

    // Chatbot functionality
    initChatbot() {
        const chatButton = document.getElementById('chatButton');
        const chatModal = document.getElementById('chatModal');
        const closeChatBtn = document.getElementById('closeChatBtn');
        const sendMessageBtn = document.getElementById('sendMessageBtn');
        const chatInput = document.getElementById('chatInput');
        const suggestionBtns = document.querySelectorAll('.suggestion-btn');
        const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
        const chatMessages = document.getElementById('chatMessages');

        // Ensure modal is hidden initially
        chatModal.classList.add('hidden');

        // Initialize scroll button for mobile
        this.initScrollButton(scrollToBottomBtn, chatMessages);

        // Open chat modal
        chatButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            chatModal.classList.remove('hidden');
            // Prevent body scroll only on mobile
            if (this.isMobileDevice()) {
                document.body.classList.add('chat-open');
            }
            // Small delay to ensure modal is rendered before focusing
            setTimeout(() => {
                chatInput.focus();
            }, 100);
        });

        // Close chat modal
        closeChatBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.closeChatModal();
        });

        // Close modal when clicking outside (on backdrop)
        chatModal.addEventListener('click', (e) => {
            if (e.target === chatModal) {
                e.preventDefault();
                e.stopPropagation();
                this.closeChatModal();
            }
        });

        // Prevent modal from closing when clicking inside the chat container
        const chatContainer = chatModal.querySelector('.chat-container');
        if (chatContainer) {
            chatContainer.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }

        // Send message on button click
        sendMessageBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.sendMessage();
        });

        // Send message on Enter key
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Handle suggestion buttons
        suggestionBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const message = btn.getAttribute('data-message');
                chatInput.value = message;
                this.sendMessage();
            });
        });

        // Close modal on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !chatModal.classList.contains('hidden')) {
                this.closeChatModal();
            }
        });

        // Handle mobile viewport changes (keyboard open/close)
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', () => {
                if (!chatModal.classList.contains('hidden')) {
                    // Adjust chat container height when keyboard opens/closes
                    const chatContainer = chatModal.querySelector('.chat-container');
                    if (chatContainer) {
                        chatContainer.style.height = `${window.visualViewport.height}px`;
                    }
                }
            });
        }

        // Prevent pull-to-refresh on mobile when chat is open
        chatModal.addEventListener('touchmove', (e) => {
            if (!chatModal.classList.contains('hidden')) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    closeChatModal() {
        const chatModal = document.getElementById('chatModal');
        const chatInput = document.getElementById('chatInput');

        chatModal.classList.add('hidden');
        // Re-enable body scroll only if it was disabled (mobile)
        document.body.classList.remove('chat-open');

        // Clear any typing indicators when closing
        this.hideTypingIndicator();

        // Reset input state
        chatInput.disabled = false;
        document.getElementById('sendMessageBtn').disabled = false;
    }

    // Helper method to detect mobile devices
    isMobileDevice() {
        // Multiple detection methods for better accuracy
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;
        const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS/i.test(userAgent);
        const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        const isSmallScreen = window.innerWidth <= 768;
        const hasDevicePixelRatio = window.devicePixelRatio > 1;

        return isMobileUA || (isTouchDevice && isSmallScreen) || (isSmallScreen && hasDevicePixelRatio);
    }

    async sendMessage() {
        const chatInput = document.getElementById('chatInput');
        const sendBtn = document.getElementById('sendMessageBtn');
        const message = chatInput.value.trim();

        if (!message) return;

        // Disable input and button during processing
        chatInput.disabled = true;
        sendBtn.disabled = true;

        // Add user message
        this.addMessage(message, 'user');
        chatInput.value = '';

        // Show typing indicator
        this.showTypingIndicator();

        try {
            // Get AI response from Gemini API
            const aiResponse = await this.getGeminiResponse(message);
            this.hideTypingIndicator();
            this.addMessage(aiResponse, 'bot');
        } catch (error) {
            this.hideTypingIndicator();
            // Fallback to local response if API fails
            const fallbackResponse = this.generateAIResponse(message);
            this.addMessage(fallbackResponse, 'bot');
            console.error('Gemini API error:', error);
        } finally {
            // Re-enable input and button
            chatInput.disabled = false;
            sendBtn.disabled = false;
            chatInput.focus();
        }
    }

    addMessage(message, sender) {
        const chatMessages = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;

        const avatar = sender === 'user' ? '👤' : '🤖';
        const currentTime = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });

        messageDiv.innerHTML = `
            <div class="message-avatar">${avatar}</div>
            <div class="message-content">
                <p>${message}</p>
                <span class="message-time">${currentTime}</span>
            </div>
        `;

        chatMessages.appendChild(messageDiv);

        // Enhanced auto-scroll for mobile and desktop
        this.scrollToBottom(chatMessages);
    }

    showTypingIndicator() {
        const chatMessages = document.getElementById('chatMessages');
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message bot-message typing-indicator';
        typingDiv.id = 'typingIndicator';

        typingDiv.innerHTML = `
            <div class="message-avatar">🤖</div>
            <div class="message-content">
                <div class="typing-indicator-container">
                    <div class="typing-text">Weather Assistant is typing</div>
                    <div class="typing-dots">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>
                </div>
            </div>
        `;

        chatMessages.appendChild(typingDiv);
        this.scrollToBottom(chatMessages);

        // Add animation to make it more engaging
        setTimeout(() => {
            const typingIndicator = document.getElementById('typingIndicator');
            if (typingIndicator) {
                typingIndicator.classList.add('active');
            }
        }, 100);
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typingIndicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    async getGeminiResponse(userMessage) {
        // Prepare weather context
        let weatherContext = '';
        if (this.currentWeatherData) {
            weatherContext = `Current weather data:
            Location: ${this.currentWeatherData.name}
            Temperature: ${Math.round(this.currentWeatherData.main.temp)}°C
            Feels like: ${Math.round(this.currentWeatherData.main.feels_like)}°C
            Weather: ${this.currentWeatherData.weather[0].description}
            Humidity: ${this.currentWeatherData.main.humidity}%
            Wind Speed: ${this.currentWeatherData.wind.speed} km/h
            Pressure: ${this.currentWeatherData.main.pressure} hPa
            Visibility: ${this.currentWeatherData.visibility} km
            `;
        } else {
            weatherContext = 'No current weather data available. ';
        }

        // Construct the prompt
        const prompt = `You are a helpful weather assistant. ${weatherContext}

        User question: ${userMessage}

        Please provide a helpful, friendly response about weather. Keep responses concise (2-3 sentences max) and use relevant emojis. If the user asks about current weather, use the provided weather data. If asking about clothing recommendations, consider the current temperature and conditions.`;

        try {
            const response = await fetch(`${this.geminiApiUrl}?key=${this.geminiApiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }]
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            if (data.candidates && data.candidates[0] && data.candidates[0].content) {
                return data.candidates[0].content.parts[0].text;
            } else {
                throw new Error('Invalid response format from Gemini API');
            }
        } catch (error) {
            console.error('Gemini API Error:', error);
            throw error;
        }
    }

    generateAIResponse(userMessage) {
        const message = userMessage.toLowerCase();

        // Weather-related responses
        const weatherResponses = [
            "🌤️ Based on current conditions, it looks like a beautiful day! The weather is perfect for outdoor activities.",
            "🌧️ I see some clouds gathering. You might want to carry an umbrella just in case!",
            "☀️ It's going to be sunny and bright! Don't forget your sunscreen and stay hydrated.",
            "❄️ Bundle up! It's quite chilly today. Perfect weather for a warm cup of cocoa.",
            "🌪️ The weather can be unpredictable. I recommend checking the latest forecast before heading out.",
            "🌈 After the rain comes the rainbow! Weather patterns are fascinating, aren't they?",
            "🌡️ Temperature variations can affect how we feel. Make sure to dress appropriately for the weather!"
        ];

        // Clothing advice responses
        const clothingResponses = [
            "👕 For today's weather, I'd recommend light, breathable clothing. Maybe a t-shirt and shorts!",
            "🧥 It's a bit chilly, so a light jacket or sweater would be perfect. Layer up!",
            "🌧️ Don't forget a waterproof jacket or raincoat. Waterproof shoes would be great too!",
            "☀️ Light colors and loose-fitting clothes will keep you cool. A hat and sunglasses are essential!",
            "❄️ Time for warm layers! Thermal wear, a heavy coat, gloves, and a warm hat will keep you cozy.",
            "🍂 Perfect weather for that cozy autumn look. A light sweater and comfortable jeans would be ideal!"
        ];

        // General responses
        const generalResponses = [
            "🤖 That's an interesting question! I'm here to help with all your weather-related queries.",
            "🌍 Weather affects us all differently. What specific weather information are you looking for?",
            "📊 I can help you understand weather patterns, forecasts, and give clothing recommendations!",
            "🔍 Let me think about that... Weather is such a complex and fascinating topic!",
            "💭 I'm constantly learning about weather patterns. Is there something specific you'd like to know?",
            "🎯 Great question! Weather can impact our daily plans significantly. How can I help you prepare?",
            "🌟 I love talking about weather! It's one of the most important factors in our daily lives."
        ];

        // Response logic based on keywords
        if (message.includes('weather') || message.includes('today') || message.includes('forecast')) {
            return weatherResponses[Math.floor(Math.random() * weatherResponses.length)];
        } else if (message.includes('wear') || message.includes('clothes') || message.includes('dress')) {
            return clothingResponses[Math.floor(Math.random() * clothingResponses.length)];
        } else if (message.includes('rain') || message.includes('sunny') || message.includes('cloud')) {
            return weatherResponses[Math.floor(Math.random() * weatherResponses.length)];
        } else if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
            return "👋 Hello there! I'm your Weather Assistant. I can help you with weather information, forecasts, and clothing recommendations. What would you like to know?";
        } else if (message.includes('thank') || message.includes('thanks')) {
            return "😊 You're very welcome! I'm always here to help with your weather questions. Stay safe and enjoy the weather!";
        } else {
            return generalResponses[Math.floor(Math.random() * generalResponses.length)];
        }
    }

    // Initialize location keywords database
    initializeLocationKeywords() {
        return [
            // Major World Cities
            { name: "New York", country: "United States", state: "New York", lat: 40.7128, lon: -74.0060, keywords: ["nyc", "big apple", "manhattan", "brooklyn"] },
            { name: "London", country: "United Kingdom", lat: 51.5074, lon: -0.1278, keywords: ["uk", "england", "britain", "gb"] },
            { name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503, keywords: ["japan", "shibuya", "shinjuku"] },
            { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522, keywords: ["france", "eiffel", "louvre"] },
            { name: "Sydney", country: "Australia", lat: -33.8688, lon: 151.2093, keywords: ["australia", "opera house", "harbour"] },
            { name: "Dubai", country: "United Arab Emirates", lat: 25.2048, lon: 55.2708, keywords: ["uae", "emirates", "burj"] },
            { name: "Singapore", country: "Singapore", lat: 1.3521, lon: 103.8198, keywords: ["sg", "marina bay", "sentosa"] },
            { name: "Hong Kong", country: "Hong Kong", lat: 22.3193, lon: 114.1694, keywords: ["hk", "victoria", "tsim sha tsui"] },

            // Indian Cities
            { name: "Mumbai", country: "India", state: "Maharashtra", lat: 19.0760, lon: 72.8777, keywords: ["bombay", "bollywood", "gateway"] },
            { name: "Delhi", country: "India", state: "Delhi", lat: 28.7041, lon: 77.1025, keywords: ["new delhi", "capital", "red fort"] },
            { name: "Bangalore", country: "India", state: "Karnataka", lat: 12.9716, lon: 77.5946, keywords: ["bengaluru", "silicon valley", "it city"] },
            { name: "Chennai", country: "India", state: "Tamil Nadu", lat: 13.0827, lon: 80.2707, keywords: ["madras", "marina beach"] },
            { name: "Kolkata", country: "India", state: "West Bengal", lat: 22.5726, lon: 88.3639, keywords: ["calcutta", "howrah"] },
            { name: "Hyderabad", country: "India", state: "Telangana", lat: 17.3850, lon: 78.4867, keywords: ["cyberabad", "charminar"] },
            { name: "Pune", country: "India", state: "Maharashtra", lat: 18.5204, lon: 73.8567, keywords: ["poona", "oxford of east"] },
            { name: "Ahmedabad", country: "India", state: "Gujarat", lat: 23.0225, lon: 72.5714, keywords: ["amdavad", "gandhinagar"] },

            // US Cities
            { name: "Los Angeles", country: "United States", state: "California", lat: 34.0522, lon: -118.2437, keywords: ["la", "hollywood", "beverly hills"] },
            { name: "Chicago", country: "United States", state: "Illinois", lat: 41.8781, lon: -87.6298, keywords: ["windy city", "illinois"] },
            { name: "Houston", country: "United States", state: "Texas", lat: 29.7604, lon: -95.3698, keywords: ["texas", "space city"] },
            { name: "Miami", country: "United States", state: "Florida", lat: 25.7617, lon: -80.1918, keywords: ["florida", "south beach"] },
            { name: "San Francisco", country: "United States", state: "California", lat: 37.7749, lon: -122.4194, keywords: ["sf", "golden gate", "silicon valley"] },
            { name: "Las Vegas", country: "United States", state: "Nevada", lat: 36.1699, lon: -115.1398, keywords: ["vegas", "sin city", "nevada"] },

            // European Cities
            { name: "Berlin", country: "Germany", lat: 52.5200, lon: 13.4050, keywords: ["germany", "brandenburg"] },
            { name: "Rome", country: "Italy", lat: 41.9028, lon: 12.4964, keywords: ["italy", "vatican", "colosseum"] },
            { name: "Madrid", country: "Spain", lat: 40.4168, lon: -3.7038, keywords: ["spain", "prado"] },
            { name: "Amsterdam", country: "Netherlands", lat: 52.3676, lon: 4.9041, keywords: ["holland", "netherlands"] },
            { name: "Barcelona", country: "Spain", lat: 41.3851, lon: 2.1734, keywords: ["catalonia", "sagrada"] },
            { name: "Vienna", country: "Austria", lat: 48.2082, lon: 16.3738, keywords: ["austria", "mozart"] },

            // Asian Cities
            { name: "Bangkok", country: "Thailand", lat: 13.7563, lon: 100.5018, keywords: ["thailand", "siam"] },
            { name: "Seoul", country: "South Korea", lat: 37.5665, lon: 126.9780, keywords: ["korea", "gangnam"] },
            { name: "Beijing", country: "China", lat: 39.9042, lon: 116.4074, keywords: ["china", "peking", "forbidden city"] },
            { name: "Shanghai", country: "China", lat: 31.2304, lon: 121.4737, keywords: ["china", "bund"] },
            { name: "Kuala Lumpur", country: "Malaysia", lat: 3.1390, lon: 101.6869, keywords: ["malaysia", "kl", "petronas"] },
            { name: "Jakarta", country: "Indonesia", lat: -6.2088, lon: 106.8456, keywords: ["indonesia", "java"] },

            // Middle East & Africa
            { name: "Cairo", country: "Egypt", lat: 30.0444, lon: 31.2357, keywords: ["egypt", "pyramids", "nile"] },
            { name: "Istanbul", country: "Turkey", lat: 41.0082, lon: 28.9784, keywords: ["turkey", "bosphorus"] },
            { name: "Tel Aviv", country: "Israel", lat: 32.0853, lon: 34.7818, keywords: ["israel", "jaffa"] },
            { name: "Cape Town", country: "South Africa", lat: -33.9249, lon: 18.4241, keywords: ["south africa", "table mountain"] },

            // South America
            { name: "São Paulo", country: "Brazil", lat: -23.5558, lon: -46.6396, keywords: ["brazil", "sao paulo"] },
            { name: "Rio de Janeiro", country: "Brazil", lat: -22.9068, lon: -43.1729, keywords: ["brazil", "rio", "copacabana"] },
            { name: "Buenos Aires", country: "Argentina", lat: -34.6118, lon: -58.3960, keywords: ["argentina", "tango"] },
            { name: "Mexico City", country: "Mexico", lat: 19.4326, lon: -99.1332, keywords: ["mexico", "cdmx"] },

            // Canada & Australia
            { name: "Toronto", country: "Canada", state: "Ontario", lat: 43.6532, lon: -79.3832, keywords: ["canada", "cn tower"] },
            { name: "Vancouver", country: "Canada", state: "British Columbia", lat: 49.2827, lon: -123.1207, keywords: ["canada", "bc"] },
            { name: "Melbourne", country: "Australia", state: "Victoria", lat: -37.8136, lon: 144.9631, keywords: ["australia", "victoria"] },
            { name: "Perth", country: "Australia", state: "Western Australia", lat: -31.9505, lon: 115.8605, keywords: ["australia", "wa"] }
        ];
    }

    // Initialize popular locations (trending/frequently searched)
    initializePopularLocations() {
        return [
            { name: "New York", country: "United States", state: "New York", lat: 40.7128, lon: -74.0060, keywords: ["nyc", "manhattan"] },
            { name: "London", country: "United Kingdom", lat: 51.5074, lon: -0.1278, keywords: ["uk", "england"] },
            { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522, keywords: ["france"] },
            { name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503, keywords: ["japan"] },
            { name: "Mumbai", country: "India", state: "Maharashtra", lat: 19.0760, lon: 72.8777, keywords: ["bombay"] },
            { name: "Delhi", country: "India", state: "Delhi", lat: 28.7041, lon: 77.1025, keywords: ["new delhi"] },
            { name: "Dubai", country: "United Arab Emirates", lat: 25.2048, lon: 55.2708, keywords: ["uae"] },
            { name: "Singapore", country: "Singapore", lat: 1.3521, lon: 103.8198, keywords: ["sg"] },
            { name: "Sydney", country: "Australia", lat: -33.8688, lon: 151.2093, keywords: ["australia"] },
            { name: "Los Angeles", country: "United States", state: "California", lat: 34.0522, lon: -118.2437, keywords: ["la", "hollywood"] }
        ];
    }

    // Load recent searches from localStorage
    loadRecentSearches() {
        try {
            const stored = localStorage.getItem('weatherApp_recentSearches');
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.warn('Error loading recent searches:', error);
            return [];
        }
    }

    // Save recent search
    saveRecentSearch(location) {
        try {
            const recentSearch = {
                name: location.name,
                country: location.country,
                state: location.state,
                lat: location.lat,
                lon: location.lon,
                displayName: location.displayName || location.name,
                timestamp: Date.now()
            };

            // Remove if already exists
            this.recentSearches = this.recentSearches.filter(item =>
                !(item.name === location.name && item.country === location.country)
            );

            // Add to beginning
            this.recentSearches.unshift(recentSearch);

            // Keep only last 10 searches
            this.recentSearches = this.recentSearches.slice(0, 10);

            // Save to localStorage
            localStorage.setItem('weatherApp_recentSearches', JSON.stringify(this.recentSearches));
        } catch (error) {
            console.warn('Error saving recent search:', error);
        }
    }

    // Enhanced scroll to bottom method for better mobile experience
    scrollToBottom(chatMessages) {
        // Use requestAnimationFrame for smooth scrolling
        requestAnimationFrame(() => {
            // For mobile devices, use smooth scrolling behavior
            if (this.isMobileDevice()) {
                chatMessages.scrollTo({
                    top: chatMessages.scrollHeight,
                    behavior: 'smooth'
                });
            } else {
                // For desktop, instant scroll is fine
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }
        });
    }

    // Initialize scroll to bottom button for mobile devices
    initScrollButton(scrollToBottomBtn, chatMessages) {
        if (!scrollToBottomBtn || !chatMessages) {
            console.warn('Scroll button or chat messages not found');
            return;
        }

        const isMobile = this.isMobileDevice();
        const isSmallScreen = window.innerWidth <= 768;
        const isTouchDevice = 'ontouchstart' in window;

        console.log('Device detection:', {
            isMobile,
            isSmallScreen,
            isTouchDevice,
            screenWidth: window.innerWidth,
            userAgent: navigator.userAgent
        });

        // Show scroll button on mobile devices, small screens, or touch devices
        if (!isMobile && !isSmallScreen && !isTouchDevice) {
            scrollToBottomBtn.style.display = 'none';
            console.log('Hiding scroll button - not mobile');
            return;
        }

        // Force show button on mobile/touch devices
        scrollToBottomBtn.style.display = 'flex';
        scrollToBottomBtn.style.visibility = 'visible';
        console.log('Scroll button initialized for mobile/touch device');

        // Show/hide scroll button based on scroll position
        const handleScroll = () => {
            const isNearBottom = chatMessages.scrollTop >= (chatMessages.scrollHeight - chatMessages.clientHeight - 50);

            if (isNearBottom) {
                scrollToBottomBtn.classList.remove('show');
            } else {
                scrollToBottomBtn.classList.add('show');
            }
        };

        // Add scroll event listener
        chatMessages.addEventListener('scroll', handleScroll);

        // Handle scroll button click
        scrollToBottomBtn.addEventListener('click', (e) => {
            e.preventDefault();
            console.log('Scroll button clicked');
            this.scrollToBottom(chatMessages);
            scrollToBottomBtn.classList.remove('show');
        });

        // Initial check after a short delay to ensure DOM is ready
        setTimeout(() => {
            handleScroll();
        }, 100);
    }
}

// Initialize the weather app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new WeatherApp();
});

// Instructions for getting a real API key
console.log(`
🌤️ Weather App Setup Instructions:

1. Get a free API key from OpenWeatherMap:
   - Visit: https://openweathermap.org/api
   - Sign up for a free account
   - Get your API key

2. Replace the mock data with real API calls:
   - Update the apiKey property in the WeatherApp class
   - Replace getMockWeatherData() with actual fetch calls to the OpenWeatherMap API

3. Example API URL format:
   - By city: https://api.openweathermap.org/data/2.5/weather?q={city}&appid={apiKey}&units=metric
   - By coordinates: https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={apiKey}&units=metric

Currently using mock data for demonstration purposes.
`);
