
import { SerialPort } from 'serialport'
import { ReadlineParser } from '@serialport/parser-readline'

let port = null
let parser = null

let scanningEnabled = false
let isConnecting = false
let reconnectTimer = null

const BAUD_RATE = 9600
const RECONNECT_DELAY = 5000
const SCAN_PREFIX = 'UID:'

let onRFIDScan = null
let onRFIDStatusChange = null
let readerConnected = false

// ================= READER STATUS =================

function setReaderStatus(connected) {
  if (readerConnected === connected) return

  readerConnected = connected

  console.log(
    connected
      ? 'RFID reader connected.'
      : 'RFID reader disconnected.'
  )

  if (typeof onRFIDStatusChange === 'function') {
    onRFIDStatusChange(connected)
  }
}

// ================= FIND ARDUINO =================

async function findArduinoPort() {
  const ports = await SerialPort.list()

  const match = ports.find(p => {
    const manufacturer = (p.manufacturer || '').toLowerCase()
    const path = (p.path || '').toLowerCase()

    return (
      manufacturer.includes('wch') ||
      manufacturer.includes('ch340') ||
      manufacturer.includes('arduino') ||
      manufacturer.includes('usb serial')
    )
  })

  return match?.path || null
}

// ================= RECONNECT =================

function scheduleReconnect() {
  if (reconnectTimer) return

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connectRFID()
  }, RECONNECT_DELAY)
}

// ================= HANDLE DISCONNECTION =================

function handleDisconnect(disconnectedPort) {
  if (port !== disconnectedPort) return

  port = null
  parser = null

  setReaderStatus(false)

  scheduleReconnect()
}

// ================= CONNECT RFID =================

async function connectRFID() {
  if (isConnecting || port?.isOpen) return

  isConnecting = true

  let newPort = null

  try {
    const path = await findArduinoPort()

    if (!path) {
      console.log('RFID reader not found. Retrying in 5 seconds...')
      return
    }

    console.log(`Connecting RFID reader on ${path}...`)

    newPort = new SerialPort({
      path,
      baudRate: BAUD_RATE,
      autoOpen: false,
    })

    port = newPort

    newPort.on('close', () => {
      handleDisconnect(newPort)
    })

    newPort.on('error', error => {
      console.error('RFID serial error:', error.message)
      handleDisconnect(newPort)
    })

    await new Promise((resolve, reject) => {
      newPort.open(error => {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    })

    if (port !== newPort || !newPort.isOpen) {
      return
    }

    setReaderStatus(true)

    parser = newPort.pipe(
      new ReadlineParser({ delimiter: '\r\n' })
    )

    parser.on('data', data => {
      if (!scanningEnabled) return

      const line = String(data).trim()

      if (!line.startsWith(SCAN_PREFIX)) return

      const uid = line.slice(SCAN_PREFIX.length).trim()

      if (!uid) return

      console.log('RFID scanned:', uid)

      if (typeof onRFIDScan === 'function') {
        Promise.resolve(onRFIDScan(uid)).catch(error => {
          console.error('RFID handler error:', error.message)
        })
      }
    })

    parser.on('error', error => {
      console.error('RFID parser error:', error.message)
    })

  } catch (error) {
    console.error('RFID connection failed:', error.message)

    if (newPort && port === newPort) {
      port = null
      parser = null
    }

    setReaderStatus(false)

  } finally {
    isConnecting = false

    if (!port?.isOpen) {
      scheduleReconnect()
    }
  }
}

// ================= PUBLIC FUNCTIONS =================

export function startRFIDScanner(handler, statusHandler) {
  if (typeof handler === 'function') {
    onRFIDScan = handler
  }

  if (typeof statusHandler === 'function') {
    onRFIDStatusChange = statusHandler

    // Immediately report current reader status.
    onRFIDStatusChange(readerConnected)
  }

  connectRFID()
}

export function startScanning() {
  scanningEnabled = true
  console.log('RFID scanning enabled.')
}

export function stopScanning() {
  scanningEnabled = false
  console.log('RFID scanning disabled.')
}

export function isRFIDConnected() {
  return Boolean(port?.isOpen)
}