
import { SerialPort } from 'serialport'

async function findSerialPorts() {
  try {
    const ports = await SerialPort.list()

    console.log('\n🔍 AVAILABLE SERIAL PORTS:\n')

    if (!ports.length) {
      console.log('No serial ports detected.')
      return
    }

    ports.forEach((port, index) => {
      console.log(`PORT ${index + 1}`)
      console.log('PATH:', port.path)
      console.log('MANUFACTURER:', port.manufacturer || 'Unknown')
      console.log('PRODUCT ID:', port.productId || 'Unknown')
      console.log('VENDOR ID:', port.vendorId || 'Unknown')
      console.log('-----------------------------')
    })
  } catch (error) {
    console.error('Serial port detection failed:', error.message)
  }
}

findSerialPorts()