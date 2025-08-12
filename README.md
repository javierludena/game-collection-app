# 🎮 Game Collection Manager

A modern, self-hosted web application for managing and analyzing your video game collection. Built with Node.js and designed with a focus on beautiful UX and insightful analytics.

![Game Collection Manager](https://img.shields.io/badge/Node.js-18+-green.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Status](https://img.shields.io/badge/status-ready-brightgreen.svg)

## ✨ Features

### 🎯 Core Features
- **Complete Collection Management** - Add, edit, delete, and organize your games
- **Advanced Search & Filtering** - Find games by title, platform, category, or condition
- **Beautiful Dashboard** - Interactive charts and statistics about your collection
- **Value Tracking** - Built-in price database for collection valuation
- **Modern UI** - Responsive design with dark/light theme support
- **Fast Performance** - Optimized for quick loading and smooth interactions

### 📊 Analytics & Insights
- Platform-wise analysis with efficiency scoring
- Collection value estimation and trends
- Acquisition timeline tracking
- CIB (Complete in Box) percentage tracking
- Smart recommendations for collection improvement

### 🎨 User Experience
- **Responsive Design** - Works perfectly on desktop, tablet, and mobile
- **Dark/Light Themes** - Automatic theme switching with persistence
- **Keyboard Shortcuts** - Power user features for quick navigation
- **Real-time Updates** - Live feedback and notifications
- **Auto-save Forms** - Never lose your work

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ and npm
- Basic knowledge of running web applications

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd game-collection
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the application**
   ```bash
   npm run dev
   ```

4. **Open your browser**
   ```
   http://localhost:3000
   ```

That's it! No database setup required - the app uses JSON files for data storage.

## 📁 Project Structure

```
game-collection/
├── src/
│   ├── app.js                 # Main Express application
│   └── services/
│       └── DataService.js     # JSON-based data management
├── views/                     # EJS templates
│   ├── layout.ejs            # Base layout
│   ├── dashboard.ejs         # Main dashboard
│   ├── collection.ejs        # Collection listing
│   ├── add-item.ejs          # Add new items
│   ├── item-detail.ejs       # Item details
│   └── error.ejs             # Error pages
├── public/
│   └── css/
│       └── style.css         # Modern CSS styling
├── data/                     # JSON data storage
│   ├── collection.json       # Your game collection
│   └── platforms.json        # Platform definitions
└── package.json
```

## 🎮 Usage Guide

### Adding Games
1. Click "Add Item" from the navigation or dashboard
2. Fill in the game details (title, platform, condition, etc.)
3. Use quick templates for common platforms
4. The app will auto-estimate values based on title and condition

### Managing Your Collection
- **Search**: Use Ctrl+K (⌘+K on Mac) to quickly search
- **Filter**: Use the filter controls to narrow down your collection
- **View Modes**: Toggle between list and card views
- **Edit Items**: Click the edit button on any item for modifications

### Keyboard Shortcuts
- `Ctrl/⌘ + K` - Focus search
- `Ctrl/⌘ + N` - Add new item
- `V` - Toggle view mode
- `E` - Edit current item (on detail page)
- `Escape` - Clear search or go back

## ⚙️ Configuration

### Environment Variables
Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
```

### Data Storage
The app uses JSON files stored in the `data/` directory:
- `collection.json` - Your game collection data
- `platforms.json` - Gaming platform definitions

### Customization
- **Themes**: The app automatically detects system theme preference
- **Price Database**: Edit the price estimates in `src/services/DataService.js`
- **Platforms**: Add new platforms in `data/platforms.json`

## 🖥️ Raspberry Pi Deployment

Perfect for self-hosting on a Raspberry Pi:

1. **Install Node.js on your Pi**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

2. **Clone and setup the application**
   ```bash
   git clone <repository-url>
   cd game-collection
   npm install --production
   ```

3. **Create a systemd service** (optional)
   ```bash
   sudo cp game-collection.service /etc/systemd/system/
   sudo systemctl enable game-collection
   sudo systemctl start game-collection
   ```

4. **Access from any device on your network**
   ```
   http://your-pi-ip:3000
   ```

## 🎨 Screenshots

### Dashboard
- Beautiful analytics with interactive charts
- Collection statistics and value tracking
- Quick actions and recent activity

### Collection View
- Comprehensive filtering and search
- List and card view modes
- Batch operations and quick actions

### Add/Edit Items
- Smart form with auto-completion
- Value estimation based on game data
- Quick templates for common scenarios

## 🔧 Development

### Available Scripts
```bash
npm run dev          # Start with nodemon for development
npm start            # Start in production mode
npm test             # Run tests (when implemented)
npm run lint         # Check code style
```

### Adding New Features
1. **Data Models**: Extend `DataService.js` for new data operations
2. **Routes**: Add new routes in `app.js`
3. **Views**: Create new EJS templates in `views/`
4. **Styling**: Extend `public/css/style.css`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- **Chart.js** for beautiful data visualizations
- **Font Awesome** for the comprehensive icon set
- **Inter Font** for clean, modern typography
- Gaming community for inspiration and feedback

## 📞 Support

- 🐛 **Bug Reports**: Open an issue on GitHub
- 💡 **Feature Requests**: Open an issue with the "enhancement" label
- 📚 **Documentation**: Check the [CLAUDE.md](CLAUDE.md) for development details
- 💬 **Questions**: Use GitHub Discussions

---

**Happy Gaming!** 🎮✨

*Made with ❤️ for game collectors everywhere*