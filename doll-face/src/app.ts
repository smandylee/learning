class DollFaceGame {
  private readonly GRID_CONTAINER_SIZE = 500 // Fixed grid container size in pixels
  private readonly GAME_DURATION = 10000 // 10 seconds in milliseconds
  private readonly HAPPY_FACE_PATH = 'faces/happy-face.png'
  private readonly START_DELAY = 1000 // 1 second delay before starting
  private readonly MAX_ATTEMPTS = 50 // Maximum number of attempts

  private grid: HTMLElement[] = []
  private gameTimer: number | null = null
  private startTime: number = 0
  private isGameRunning: boolean = false
  private filledCells: number = 0
  private totalAttempts: number = 0 // Track total attempts separately from filled cells
  private gridSize: number

  constructor() {
    this.gridSize = this.calculateGridSize(this.MAX_ATTEMPTS)
    this.initializeElements()
    this.setupEventListeners()
  }

  private calculateGridSize(maxAttempts: number): number {
    // Find the smallest perfect square that is >= maxAttempts
    return Math.ceil(Math.sqrt(maxAttempts))
  }

  private initializeElements() {
    const gridContainer = document.getElementById('grid')
    if (!gridContainer) throw new Error('Grid container not found')

    // Set grid template columns based on calculated grid size
    gridContainer.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`

    // Create grid cells
    const totalCells = this.gridSize * this.gridSize
    for (let i = 0; i < totalCells; i++) {
      const cell = document.createElement('div')
      cell.className = 'grid-cell'
      const img = document.createElement('img')
      img.src = this.HAPPY_FACE_PATH
      cell.appendChild(img)
      gridContainer.appendChild(cell)
      this.grid.push(cell)
    }
  }

  // Method to change max attempts and update grid accordingly
  public setMaxAttempts(maxAttempts: number) {
    const newGridSize = this.calculateGridSize(maxAttempts)
    this.setGridSize(newGridSize)
  }

  // Method to change grid size
  public setGridSize(size: number) {
    this.gridSize = size
    this.resetGrid() // Clear current grid

    // Remove all existing cells
    const gridContainer = document.getElementById('grid')
    if (!gridContainer) return

    while (gridContainer.firstChild) {
      gridContainer.removeChild(gridContainer.firstChild)
    }

    this.grid = [] // Clear grid array

    // Update grid template
    gridContainer.style.gridTemplateColumns = `repeat(${size}, 1fr)`

    // Create new cells
    for (let i = 0; i < size * size; i++) {
      const cell = document.createElement('div')
      cell.className = 'grid-cell'
      const img = document.createElement('img')
      img.src = this.HAPPY_FACE_PATH
      cell.appendChild(img)
      gridContainer.appendChild(cell)
      this.grid.push(cell)
    }
  }

  private setupEventListeners() {
    const startButton = document.getElementById('start-button')
    const stopButton = document.getElementById('stop-button')
    const status = document.getElementById('status')

    if (!startButton || !stopButton || !status) {
      throw new Error('Required elements not found')
    }

    startButton.addEventListener('click', () => this.startGame())
    stopButton.addEventListener('click', () => this.stopGame())

    // Add "ka" voice detection using keyboard 'K' key for testing
    document.addEventListener('keydown', (event) => {
      if (event.key.toLowerCase() === 'k' && this.isGameRunning) {
        this.handleKaSound()
      }
    })
  }

  private startGame() {
    if (this.isGameRunning) return

    // Reset grid first
    this.resetGrid()

    const startButton = document.getElementById('start-button')
    const stopButton = document.getElementById('stop-button')
    const status = document.getElementById('status')

    if (startButton && stopButton) {
      startButton.style.display = 'none'
      stopButton.style.display = 'inline-block'
    }

    // Delay the start by 1 second
    setTimeout(() => {
      this.isGameRunning = true
      this.startTime = Date.now()

      if (status) {
        status.textContent = 'Say "ka" to fill the grid with happy faces!'
      }

      // Start the timer
      this.updateTimer()
      this.gameTimer = window.setInterval(() => {
        this.updateTimer()
      }, 100)
    }, this.START_DELAY)
  }

  private stopGame() {
    if (!this.isGameRunning) return

    this.isGameRunning = false
    if (this.gameTimer !== null) {
      clearInterval(this.gameTimer)
      this.gameTimer = null
    }

    const startButton = document.getElementById('start-button')
    const stopButton = document.getElementById('stop-button')
    const status = document.getElementById('status')
    const timer = document.getElementById('timer')

    if (startButton && stopButton) {
      startButton.style.display = 'inline-block'
      stopButton.style.display = 'none'
    }

    if (status) {
      const totalCells = this.gridSize * this.gridSize
      status.textContent = `Recording stopped. You have filled ${this.totalAttempts} attempts out of ${totalCells}. Press Start to try again!`
    }
    if (timer) {
      timer.textContent = 'Time: 10s'
    }
  }

  private resetGrid() {
    // Only reset the grid, don't touch the timer
    this.filledCells = 0
    this.totalAttempts = 0 // Reset total attempts as well

    // Reset all grid cells
    this.grid.forEach((cell) => {
      const img = cell.querySelector('img')
      if (img) {
        img.classList.remove('visible')
      }
    })

    // Reset attempts display
    const attempts = document.getElementById('attempts')
    if (attempts) {
      const totalCells = this.gridSize * this.gridSize
      attempts.textContent = `Attempts: 0/${totalCells}`
    }
  }

  private updateTimer() {
    const timer = document.getElementById('timer')
    const attempts = document.getElementById('attempts')
    const elapsed = Date.now() - this.startTime
    const remaining = Math.max(0, this.GAME_DURATION - elapsed)
    const seconds = Math.ceil(remaining / 1000)

    if (timer) {
      timer.textContent = `Time: ${seconds}s`
    }

    if (attempts) {
      const totalCells = this.gridSize * this.gridSize
      attempts.textContent = `Attempts: ${this.totalAttempts}/${totalCells}`
    }

    if (remaining <= 0) {
      this.stopGame()
    }
  }

  private handleKaSound() {
    if (!this.isGameRunning) return

    this.totalAttempts++ // Increment total attempts regardless of grid state
    
    // Update attempts display immediately
    const attempts = document.getElementById('attempts')
    if (attempts) {
      const totalCells = this.gridSize * this.gridSize
      attempts.textContent = `Attempts: ${this.totalAttempts}/${totalCells}`
    }

    // Only try to fill a cell if there are empty ones
    if (this.filledCells < this.gridSize * this.gridSize) {
      // Find the next empty cell and fill it
      const emptyCell = this.grid.find((cell) => !cell.querySelector('img')?.classList.contains('visible'))

      if (emptyCell) {
        const img = emptyCell.querySelector('img')
        if (img) {
          img.classList.add('visible')
          this.filledCells++
        }
      }
    }

    // Update status to show the encouraging message while playing
    const status = document.getElementById('status')
    if (status) {
      status.textContent = 'Say "ka" to fill the grid with happy faces!'
    }
  }
}

window.addEventListener('load', () => {
  const game = new DollFaceGame()
  game.setMaxAttempts(5) // Will create a 10x10 grid (100 cells)
})
