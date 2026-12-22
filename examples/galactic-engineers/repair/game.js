// Galactic Engineers - Card Game
// Game state and logic

// Game constants
const MAX_TURNS = 10;
const STARTING_HAND_SIZE = 3;
const STARTING_RESOURCES = { energy: 3, materials: 2 };

// Card definitions
const CARD_TYPES = {
    RESOURCE: 'resource',
    BUILDING: 'building',
    UPGRADE: 'upgrade',
    REACTION: 'reaction',
    EVENT: 'event'
};

const CARDS = [
    // Resource cards
    { id: 1, name: "Solar Energy", type: CARD_TYPES.RESOURCE, cost: { energy: 1 }, effect: "Gain 1 energy", resource: "energy", amount: 1 },
    { id: 2, name: "Mineral Ore", type: CARD_TYPES.RESOURCE, cost: { energy: 1 }, effect: "Gain 1 material", resource: "materials", amount: 1 },
    
    // Building cards
    { id: 3, name: "Solar Array", type: CARD_TYPES.BUILDING, cost: { energy: 2, materials: 1 }, effect: "Generate 1 energy per turn", points: 1 },
    { id: 4, name: "Mining Rig", type: CARD_TYPES.BUILDING, cost: { energy: 3, materials: 2 }, effect: "Generate 1 material per turn", points: 1 },
    { id: 5, name: "Habitat", type: CARD_TYPES.BUILDING, cost: { energy: 2, materials: 2 }, effect: "Generate 1 point", points: 1 },
    
    // Upgrade cards
    { id: 6, name: "Advanced Panels", type: CARD_TYPES.UPGRADE, cost: { energy: 2, materials: 1 }, effect: "Double energy generation", target: "solar" },
    { id: 7, name: "Enhanced Drills", type: CARD_TYPES.UPGRADE, cost: { energy: 3, materials: 2 }, effect: "Double material generation", target: "mining" },
    
    // Reaction cards
    { id: 8, name: "Emergency Shield", type: CARD_TYPES.REACTION, cost: { energy: 1 }, effect: "Prevent 1 damage next turn", reaction: true },
    { id: 9, name: "Resource Redistribution", type: CARD_TYPES.REACTION, cost: { energy: 2 }, effect: "Move 1 resource to another building", reaction: true },
    
    // Event cards
    { id: 10, name: "Solar Flare", type: CARD_TYPES.EVENT, cost: { energy: 1 }, effect: "All buildings generate 2 energy", event: true },
    { id: 11, name: "Resource Shortage", type: CARD_TYPES.EVENT, cost: { energy: 1 }, effect: "All buildings generate 0 energy", event: true }
];

// Game state
let gameState = {
    turn: 1,
    currentPlayer: 'player',
    player: {
        resources: { ...STARTING_RESOURCES },
        hand: [],
        playArea: [],
        deck: [],
        discard: [],
        points: 0
    },
    opponent: {
        resources: { ...STARTING_RESOURCES },
        hand: [],
        playArea: [],
        deck: [],
        discard: [],
        points: 0
    },
    market: [],
    log: [],
    gameOver: false,
    sharedDeck: []
};

// Initialize game
function initGame() {
    createDeck();
    shuffleDeck();
    dealStartingHands();
    populateMarket();
    updateDisplay();
    addToLog("Game started! You are the Engineer.");
    addToLog("Collect resources, build structures, and upgrade your facilities.");
}

// Create initial deck
function createDeck() {
    // Create a shared deck with 2 copies of each card for variety
    gameState.sharedDeck = [];
    
    for (let i = 0; i < 2; i++) {
        CARDS.forEach(card => {
            gameState.sharedDeck.push({ ...card });
        });
    }
}

// Shuffle deck using Fisher-Yates algorithm
function shuffleDeck() {
    for (let i = gameState.sharedDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [gameState.sharedDeck[i], gameState.sharedDeck[j]] = [gameState.sharedDeck[j], gameState.sharedDeck[i]];
    }
}

// Deal starting hands
function dealStartingHands() {
    // Draw starting hands
    for (let i = 0; i < STARTING_HAND_SIZE; i++) {
        drawCard('player');
        drawCard('opponent');
    }
}

// Draw a card from deck
function drawCard(player) {
    if (gameState.sharedDeck.length === 0) {
        // Reshuffle discard pile into deck
        gameState.sharedDeck = [...gameState[player].discard];
        gameState[player].discard = [];
        shuffleDeck();
    }
    
    if (gameState.sharedDeck.length > 0) {
        const card = gameState.sharedDeck.pop();
        gameState[player].hand.push(card);
        return card;
    }
    return null;
}

// Populate market with cards
function populateMarket() {
    gameState.market = [];
    // Draw 5 cards from the shared deck
    for (let i = 0; i < 5; i++) {
        if (gameState.sharedDeck.length > 0) {
            const card = gameState.sharedDeck.pop();
            gameState.market.push(card);
        }
    }
}

// Player actions
function playCard(cardId, player) {
    if (gameState.gameOver) return;
    
    const cardIndex = gameState[player].hand.findIndex(card => card.id === cardId);
    if (cardIndex === -1) return;
    
    const card = gameState[player].hand[cardIndex];
    
    // Check if player can afford the card
    if (!canAffordCard(player, card)) {
        addToLog(`${player === 'player' ? 'You' : 'Opponent'} cannot afford ${card.name}`);
        return;
    }
    
    // Deduct cost
    deductCost(player, card);
    
    // Remove from hand
    gameState[player].hand.splice(cardIndex, 1);
    
    // Handle card effects
    handleCardEffect(player, card);
    
    // Add to play area
    gameState[player].playArea.push(card);
    
    addToLog(`${player === 'player' ? 'You' : 'Opponent'} played ${card.name}`);
    updateDisplay();
}

// Check if player can afford a card
function canAffordCard(player, card) {
    return (gameState[player].resources.energy >= (card.cost.energy || 0) &&
            gameState[player].resources.materials >= (card.cost.materials || 0));
}

// Deduct cost from player resources
function deductCost(player, card) {
    gameState[player].resources.energy -= (card.cost.energy || 0);
    gameState[player].resources.materials -= (card.cost.materials || 0);
}

// Handle card effects
function handleCardEffect(player, card) {
    switch (card.type) {
        case CARD_TYPES.RESOURCE:
            gameState[player].resources[card.resource] += card.amount;
            break;
        case CARD_TYPES.BUILDING:
            // Buildings generate resources each turn
            break;
        case CARD_TYPES.UPGRADE:
            // Apply upgrade to existing building
            applyUpgrade(player, card);
            break;
        case CARD_TYPES.REACTION:
            // Reactions are played immediately
            break;
        case CARD_TYPES.EVENT:
            // Events affect all buildings
            handleEvent(player, card);
            break;
    }
}

// Apply upgrade to existing building
function applyUpgrade(player, upgradeCard) {
    // Find the first building of the target type to upgrade
    const buildingIndex = gameState[player].playArea.findIndex(card => 
        card.type === CARD_TYPES.BUILDING && 
        (upgradeCard.target === 'solar' && card.name.includes('Solar')) ||
        (upgradeCard.target === 'mining' && card.name.includes('Mining'))
    );
    
    if (buildingIndex !== -1) {
        // For simplicity, we'll just add points to the building
        gameState[player].playArea[buildingIndex].points = (gameState[player].playArea[buildingIndex].points || 0) + 1;
        addToLog(`${player === 'player' ? 'You' : 'Opponent'} upgraded a building with ${upgradeCard.name}`);
    }
}

// Handle event cards
function handleEvent(player, eventCard) {
    if (eventCard.name === "Solar Flare") {
        // All buildings generate 2 energy
        gameState[player].playArea.forEach(card => {
            if (card.type === CARD_TYPES.BUILDING) {
                gameState[player].resources.energy += 2;
            }
        });
        addToLog(`${player === 'player' ? 'You' : 'Opponent'} triggered Solar Flare! All buildings generate 2 energy.`);
    } else if (eventCard.name === "Resource Shortage") {
        // All buildings generate 0 energy
        addToLog(`${player === 'player' ? 'You' : 'Opponent'} triggered Resource Shortage! Buildings generate no energy.`);
    }
}

// End turn
function endTurn() {
    if (gameState.gameOver) return;
    
    // Generate resources from buildings
    generateResources('player');
    
    // Draw new cards
    drawCard('player');
    
    // Discard hand and draw new cards
    discardHand('player');
    drawNewHand('player');
    
    // Switch to opponent's turn
    gameState.currentPlayer = 'opponent';
    
    // Check for game end
    if (gameState.turn >= MAX_TURNS) {
        endGame();
        return;
    }
    
    // Refresh market
    populateMarket();
    
    addToLog(`Turn ${gameState.turn} begins`);
    updateDisplay();
    
    // Opponent's turn AI
    if (gameState.currentPlayer === 'opponent') {
        setTimeout(opponentTurn, 1000);
    }
}

// Generate resources from buildings
function generateResources(player) {
    gameState[player].playArea.forEach(card => {
        if (card.type === CARD_TYPES.BUILDING) {
            if (card.name.includes('Solar')) {
                gameState[player].resources.energy += 1;
            } else if (card.name.includes('Mining')) {
                gameState[player].resources.materials += 1;
            } else if (card.name.includes('Habitat')) {
                gameState[player].points += 1;
            }
        }
    });
}

// Discard player's hand
function discardHand(player) {
    gameState[player].discard.push(...gameState[player].hand);
    gameState[player].hand = [];
}

// Draw new hand for player
function drawNewHand(player) {
    for (let i = 0; i < STARTING_HAND_SIZE; i++) {
        drawCard(player);
    }
}

// Opponent AI turn
function opponentTurn() {
    if (gameState.gameOver) return;
    
    // Generate resources from opponent's buildings
    generateResources('opponent');
    
    // Draw new cards for opponent
    drawCard('opponent');
    
    // Discard hand and draw new cards
    discardHand('opponent');
    drawNewHand('opponent');
    
    // Simple AI: play the first affordable card
    const affordableCards = gameState.opponent.hand.filter(card => 
        canAffordCard('opponent', card)
    );
    
    if (affordableCards.length > 0) {
        const cardToPlay = affordableCards[0];
        playCard(cardToPlay.id, 'opponent');
    } else {
        // If no affordable cards, just end turn
        endTurn();
    }
}

// End game and determine winner
function endGame() {
    gameState.gameOver = true;
    
    const playerPoints = gameState.player.points;
    const opponentPoints = gameState.opponent.points;
    
    let message = "";
    if (playerPoints > opponentPoints) {
        message = "You win! Congratulations on your successful engineering project!";
    } else if (opponentPoints > playerPoints) {
        message = "Opponent wins! Better luck next time.";
    } else {
        message = "It's a tie! Both engineers have built impressive facilities!";
    }
    
    addToLog(message);
    addToLog(`Final Score - You: ${playerPoints}, Opponent: ${opponentPoints}`);
    updateDisplay();
}

// Add to game log
function addToLog(message) {
    gameState.log.push(`[${new Date().toLocaleTimeString()}] ${message}`);
    if (gameState.log.length > 10) {
        gameState.log.shift();
    }
    updateLogDisplay();
}

// Update log display
function updateLogDisplay() {
    const logContent = document.getElementById('log-content');
    logContent.innerHTML = gameState.log.map(entry => `<div>${entry}</div>`).join('');
    logContent.scrollTop = logContent.scrollHeight;
}

// Update display
function updateDisplay() {
    // Update turn count
    document.getElementById('turn-count').textContent = gameState.turn;
    
    // Update player info
    document.getElementById('player-name').textContent = gameState.currentPlayer === 'player' ? 'Engineer' : 'Opponent';
    
    // Update resources
    document.getElementById('player-energy').textContent = gameState.player.resources.energy;
    document.getElementById('player-materials').textContent = gameState.player.resources.materials;
    document.getElementById('player-points').textContent = gameState.player.points;
    document.getElementById('opponent-energy').textContent = gameState.opponent.resources.energy;
    document.getElementById('opponent-materials').textContent = gameState.opponent.resources.materials;
    document.getElementById('opponent-points').textContent = gameState.opponent.points;
    
    // Update hands
    updateHandDisplay('player');
    updateHandDisplay('opponent');
    
    // Update play areas
    updatePlayAreaDisplay('player');
    updatePlayAreaDisplay('opponent');
    
    // Update market
    updateMarketDisplay();
}

// Update hand display
function updateHandDisplay(player) {
    const handElement = document.getElementById(`${player}-hand`);
    handElement.innerHTML = '';
    
    gameState[player].hand.forEach(card => {
        const cardElement = createCardElement(card, player);
        cardElement.addEventListener('click', () => {
            if (gameState.currentPlayer === player && !gameState.gameOver) {
                playCard(card.id, player);
            }
        });
        handElement.appendChild(cardElement);
    });
}

// Update play area display
function updatePlayAreaDisplay(player) {
    const playAreaElement = document.getElementById(`${player}-play-area`);
    playAreaElement.innerHTML = '';
    
    gameState[player].playArea.forEach(card => {
        const cardElement = createCardElement(card, player);
        playAreaElement.appendChild(cardElement);
    });
}

// Update market display
function updateMarketDisplay() {
    const marketElement = document.getElementById('market');
    marketElement.innerHTML = '';
    
    gameState.market.forEach(card => {
        const cardElement = createCardElement(card, 'market');
        cardElement.addEventListener('click', () => {
            if (gameState.currentPlayer === 'player' && !gameState.gameOver) {
                // Buy card from market
                buyCardFromMarket(card.id);
            }
        });
        marketElement.appendChild(cardElement);
    });
}

// Buy card from market
function buyCardFromMarket(cardId) {
    const cardIndex = gameState.market.findIndex(card => card.id === cardId);
    if (cardIndex === -1) return;
    
    const card = gameState.market[cardIndex];
    
    // Check if player can afford
    if (!canAffordCard('player', card)) {
        addToLog("You cannot afford that card!");
        return;
    }
    
    // Deduct cost
    deductCost('player', card);
    
    // Remove from market
    gameState.market.splice(cardIndex, 1);
    
    // Add to discard pile
    gameState.player.discard.push(card);
    
    // Add to play area (for simplicity, we'll treat it as played)
    gameState.player.playArea.push(card);
    
    addToLog(`You bought ${card.name}`);
    updateDisplay();
}

// Create card element
function createCardElement(card, player) {
    const cardElement = document.createElement('div');
    cardElement.className = `card card-${card.type}`;
    cardElement.dataset.cardId = card.id;
    
    // Add card type indicator
    const typeIndicator = document.createElement('div');
    typeIndicator.className = 'card-type';
    typeIndicator.textContent = card.type.substring(0, 1).toUpperCase();
    cardElement.appendChild(typeIndicator);
    
    // Add card title
    const titleElement = document.createElement('div');
    titleElement.className = 'card-title';
    titleElement.textContent = card.name;
    cardElement.appendChild(titleElement);
    
    // Add cost
    const costElement = document.createElement('div');
    costElement.className = 'card-cost';
    
    if (card.cost.energy) {
        costElement.innerHTML += `<span>⚡${card.cost.energy}</span>`;
    }
    if (card.cost.materials) {
        costElement.innerHTML += `<span>⚙️${card.cost.materials}</span>`;
    }
    
    cardElement.appendChild(costElement);
    
    // Add effect
    const effectElement = document.createElement('div');
    effectElement.className = 'card-effect';
    effectElement.textContent = card.effect;
    cardElement.appendChild(effectElement);
    
    return cardElement;
}

// Restart game
function restartGame() {
    gameState = {
        turn: 1,
        currentPlayer: 'player',
        player: {
            resources: { ...STARTING_RESOURCES },
            hand: [],
            playArea: [],
            deck: [],
            discard: [],
            points: 0
        },
        opponent: {
            resources: { ...STARTING_RESOURCES },
            hand: [],
            playArea: [],
            deck: [],
            discard: [],
            points: 0
        },
        market: [],
        log: [],
        gameOver: false,
        sharedDeck: []
    };
    
    initGame();
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    initGame();
    
    document.getElementById('end-turn-btn').addEventListener('click', endTurn);
    document.getElementById('restart-btn').addEventListener('click', restartGame);
});