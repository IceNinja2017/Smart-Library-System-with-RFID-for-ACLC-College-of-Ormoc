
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

function findArduinoPort() {
  return SerialPort.list().then(ports => {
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
  })
}

function scheduleReconnect() {
  if (reconnectTimer || isConnecting) return

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connectRFID()
  }, RECONNECT_DELAY)
}

async function connectRFID() {
  if (isConnecting || port?.isOpen) return

  isConnecting = true

  try {
    const path = await findArduinoPort()

    if (!path) {
      console.log('RFID reader not found. Retrying...')
      return
    }

    console.log(`Connecting RFID reader on ${path}...`)

    const newPort = new SerialPort({
      path,
      baudRate: BAUD_RATE,
      autoOpen: false,
    })

    port = newPort

    await new Promise((resolve, reject) => {
      newPort.open(error => {
        if (error) reject(error)
        else resolve()
      })
    })

    console.log('RFID reader connected.')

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

    newPort.on('close', () => {
      console.log('RFID reader disconnected.')

      if (port === newPort) {
        port = null
        parser = null
      }

      scheduleReconnect()
    })

    newPort.on('error', error => {
      console.error('RFID serial error:', error.message)

      if (port === newPort) {
        port = null
        parser = null
      }

      scheduleReconnect()
    })
  } catch (error) {
    console.error('RFID connection failed:', error.message)

    if (port && !port.isOpen) {
      port = null
      parser = null
    }

    scheduleReconnect()
  } finally {
    isConnecting = false
  }
}

export function startRFIDScanner(handler) {
  if (typeof handler === 'function') {
    onRFIDScan = handler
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