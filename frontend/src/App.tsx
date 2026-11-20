// OWNER: B
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { CustomerChat } from './pages/CustomerChat'
import { Impact } from './pages/Impact'
import { Ndr } from './pages/Ndr'
import { NotFound } from './pages/NotFound'
import { OrderDetail } from './pages/OrderDetail'
import { Orders } from './pages/Orders'
import { Overview } from './pages/Overview'
import { Policies } from './pages/Policies'
import { VoiceLab } from './pages/VoiceLab'

export default function App() {
  return (
    <Routes>
      <Route path="/customer/:id" element={<CustomerChat />} />
      <Route
        path="*"
        element={
          <Layout>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/orders/:id" element={<OrderDetail />} />
              <Route path="/ndr" element={<Ndr />} />
              <Route path="/policies" element={<Policies />} />
              <Route path="/impact" element={<Impact />} />
              <Route path="/voice-lab" element={<VoiceLab />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  )
}
