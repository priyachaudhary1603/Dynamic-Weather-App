# 🌤️ Weather App

A responsive weather web application that displays current weather information for your location or any city worldwide. Built with HTML, CSS, and JavaScript with a modern card-based UI design.

## ✨ Features

- **Current Location Weather**: Automatically detects and displays weather for your current location
- **City Search**: Search for weather information by city name
- **AI Weather Chatbot**: Interactive chatbot powered by Google Gemini AI for weather-related questions
- **Dynamic Video Backgrounds**: Weather-responsive video backgrounds (sunny, rainy, cloudy, thunderstorm, etc.)
- **Responsive Design**: Optimized for both mobile and desktop devices
- **Modern UI**: Clean card-based design with weather emojis and immersive backgrounds
- **Detailed Weather Info**: Temperature, humidity, wind speed, pressure, visibility, sunrise/sunset times
- **Real-time Data**: Fetches current weather conditions
- **Smart Conversations**: AI assistant provides contextual weather advice and clothing recommendations
- **Automatic Location**: Detects user location automatically for precise weather data

## 🚀 Getting Started

### Prerequisites

- A modern web browser
- Internet connection
- OpenWeatherMap API key (free)
- Google Gemini API key (free) for chatbot functionality

### Setup Instructions

1. **Clone or Download** this repository to your local machine

2. **Get API Keys**:
   - **OpenWeatherMap API**: Visit [OpenWeatherMap API](https://openweathermap.org/api), sign up and get your API key
   - **Google Gemini API**: Visit [Google AI Studio](https://makersuite.google.com/app/apikey), sign up and get your API key

3. **Configure API Keys**:
   - Open `config.js`
   - Replace the placeholder values with your actual API keys:
     ```javascript
     const CONFIG = {
         WEATHER_API_KEY: 'your_openweather_api_key_here',
         GEMINI_API_KEY: 'your_gemini_api_key_here',
         // ... other config
     };
     ```

4. **Run the Application**:
   - Open `index.html` in your web browser
   - Or serve it using a local web server (recommended for API calls)

5. **Test Features**:
   - Click "Use Current Location" or search for a city
   - Click the chat button (💬) to open the AI chatbot
   - Ask weather-related questions to the AI assistant

## 📱 Usage

1. **Current Location**: Click the "📍 Use Current Location" button to get weather for your current location
2. **Search by City**: Enter a city name in the search box and click the search button or press Enter
3. **View Details**: The app displays temperature, weather conditions, and additional details in responsive cards
4. **AI Chatbot**: Click the floating chat button (💬) to open the AI weather assistant
5. **Ask Questions**: Type weather-related questions and get intelligent responses based on current conditions

## 🎨 Features Overview

### Main Weather Card
- Current temperature with weather emoji
- City name and current date
- Weather description and "feels like" temperature

### Detail Cards
- 💨 Wind Speed
- 💧 Humidity
- 👁️ Visibility
- 🌡️ Atmospheric Pressure
- 🌅 Sunrise Time
- 🌇 Sunset Time

### AI Chatbot Features
- **Context-Aware**: Uses current weather data to provide relevant responses
- **Smart Suggestions**: Quick suggestion buttons for common questions
- **Typing Indicator**: Visual feedback when AI is generating responses
- **Weather Advice**: Provides clothing recommendations based on current conditions
- **Natural Conversation**: Powered by Google Gemini AI for intelligent responses
- **Fallback Support**: Works with local responses if API is unavailable

### Dynamic Video Backgrounds
- **Weather-Responsive**: Background changes based on current weather conditions
- **Smooth Transitions**: Seamless video transitions with fade effects
- **Multiple Fallbacks**: CDN videos → Local videos → Animated gradients
- **Optimized Performance**: Efficient loading with timeout handling
- **Weather Types Supported**:
  - ☀️ **Sunny**: Bright, warm video backgrounds
  - ⛅ **Cloudy**: Overcast sky animations
  - 🌧️ **Rainy**: Rain drop and storm effects
  - ⛈️ **Thunderstorm**: Lightning and storm visuals
  - ❄️ **Snowy**: Snow falling animations
  - 🌫️ **Misty/Foggy**: Atmospheric fog effects

## 📱 Responsive Design

The app is fully responsive and adapts to different screen sizes:
- **Desktop**: Multi-column grid layout for detail cards
- **Tablet**: Optimized spacing and card arrangement
- **Mobile**: Single-column layout with touch-friendly buttons

## 🛠️ Technical Details

### Technologies Used
- **HTML5**: Semantic markup structure
- **CSS3**: Modern styling with Flexbox and Grid
- **JavaScript ES6+**: Weather API integration and DOM manipulation
- **Google Fonts**: Poppins font family for modern typography

### API Integration
- Uses OpenWeatherMap API for weather data
- Geolocation API for current location detection
- Responsive error handling and loading states

## 🔧 Customization

### Adding New Weather Details
1. Add new HTML elements in the weather details section
2. Update the CSS for styling
3. Modify the `displayWeather()` function to populate the new data

### Changing the Design
- Modify `style.css` to change colors, fonts, or layout
- Update weather emojis in the `getWeatherIcon()` function
- Customize the gradient background in the body styles

## 📝 Current Status

The app currently uses mock data for demonstration purposes. To use real weather data:

1. Get an API key from OpenWeatherMap
2. Replace mock functions with actual API calls
3. Handle API rate limits and error responses

## 🤝 Contributing

Feel free to fork this project and submit pull requests for improvements:
- Add weather forecasts
- Implement weather maps
- Add more weather details
- Improve error handling
- Add unit tests

## 📄 License

This project is open source and available under the MIT License.

## 🙏 Acknowledgments

- Weather data provided by [OpenWeatherMap](https://openweathermap.org/)
- Icons and emojis for weather representation
- Google Fonts for typography
