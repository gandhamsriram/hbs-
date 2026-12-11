import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { ShieldAlert, Sparkles, CreditCard, UtensilsCrossed, CheckCircle2 } from 'lucide-react';
import { getRoomPrice, formatINR } from '../utils/pricing';

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state;

  const [laundryConfig, setLaundryConfig] = useState({
    enabled: true,
    price: 4800,
    totalWashes: 40,
    validityLabel: 'One Academic Year'
  });
  const [includeLaundry, setIncludeLaundry] = useState(false);

  useEffect(() => {
    api.get('/student/laundry/config')
      .then(({ data }) => setLaundryConfig(data))
      .catch((err) => console.error('Failed to load laundry config', err));
  }, []);

  if (!state || !state.selectedBed) {
    return (
      <div className="mt-20 text-center">
        <p className="text-xl text-slate-600">No booking selected.</p>
        <button onClick={() => navigate('/rooms')} className="text-primary-600 mt-4 underline">Go Back</button>
      </div>
    );
  }

  const { selectedBed, typeDesc, roomNum, type, sharing } = state;
  const roomPrice = getRoomPrice(sharing, type, selectedBed.price);
  const laundryPrice = includeLaundry && laundryConfig.enabled ? Number(laundryConfig.price) : 0;
  const totalAmount = roomPrice + laundryPrice;

  return (
    <div className="max-w-3xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Checkout &amp; Amenities</h1>
      
      <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-200">
        <div className="bg-primary-50 p-6 border-b border-primary-100">
          <div className="flex justify-between items-start gap-4">
            <div>
              <p className="text-sm font-bold text-primary-600 tracking-wider mb-1">RESERVATION SUMMARY</p>
              <h2 className="text-2xl font-bold text-slate-800">Room {roomNum} • Bed {selectedBed.bedNumber}</h2>
              <p className="text-slate-600">{typeDesc}</p>
            </div>
            <div className="bg-white px-4 py-2 rounded-lg font-mono font-bold text-slate-700 shadow-sm border border-slate-100">
              {formatINR(totalAmount)}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Mess Service Included */}
          <div className="flex items-start gap-4 p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200">
            <div className="bg-emerald-100 p-3 rounded-full text-emerald-600 shrink-0">
              <UtensilsCrossed size={24} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Mess Service – Included</h3>
              <p className="text-sm text-slate-600">Your hostel accommodation includes mess facilities with daily breakfast, lunch, and dinner.</p>
            </div>
          </div>

          {/* Optional Laundry Subscription */}
          {laundryConfig.enabled && (
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-start gap-3">
                <div className="bg-blue-100 p-2.5 rounded-full text-blue-600 shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">Optional Laundry Subscription</h3>
                  <p className="text-sm text-slate-600">
                    Enjoy convenient laundry services throughout your hostel stay. Choose a subscription that suits your needs.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setIncludeLaundry(true)}
                  className={`text-left p-4 rounded-2xl border-2 transition-all ${
                    includeLaundry
                      ? 'border-primary-500 bg-primary-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-primary-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800 text-sm">With Laundry Service</span>
                    <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${includeLaundry ? 'border-primary-600 bg-primary-600' : 'border-slate-300'}`}>
                      {includeLaundry && <CheckCircle2 size={12} className="text-white" />}
                    </span>
                  </div>
                  <div className="text-lg font-mono font-bold text-primary-700">{formatINR(laundryConfig.price)}</div>
                  <ul className="text-xs text-slate-600 mt-2 space-y-1">
                    <li>Washes Included: {laundryConfig.totalWashes} washes</li>
                    <li>Validity: {laundryConfig.validityLabel}</li>
                    <li>Status: Optional Add-on</li>
                  </ul>
                </button>

                <button
                  type="button"
                  onClick={() => setIncludeLaundry(false)}
                  className={`text-left p-4 rounded-2xl border-2 transition-all ${
                    !includeLaundry
                      ? 'border-primary-500 bg-primary-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-primary-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800 text-sm">Without Laundry Service</span>
                    <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${!includeLaundry ? 'border-primary-600 bg-primary-600' : 'border-slate-300'}`}>
                      {!includeLaundry && <CheckCircle2 size={12} className="text-white" />}
                    </span>
                  </div>
                  <div className="text-lg font-mono font-bold text-slate-700">₹0</div>
                  <p className="text-xs text-slate-500 mt-2">Laundry Service: Not Selected</p>
                </button>
              </div>
            </div>
          )}

          {/* Price Breakdown */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Room Price</span>
              <span className="font-mono font-semibold text-slate-800">{formatINR(roomPrice)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Mess Service</span>
              <span className="font-semibold text-emerald-700">Included</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Laundry Subscription {includeLaundry ? '(Optional)' : ''}</span>
              <span className="font-mono font-semibold text-slate-800">{formatINR(laundryPrice)}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between text-base font-bold text-slate-800">
              <span>Total Amount</span>
              <span className="font-mono text-primary-700">{formatINR(totalAmount)}</span>
            </div>
          </div>

          <div className="flex items-start gap-4 p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
            <div className="bg-amber-100 p-3 rounded-full text-amber-600 shrink-0">
              <ShieldAlert size={24} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">First-Pay-First-Serve</h3>
              <p className="text-sm text-slate-600">You must complete the payment. If another student pays for this bed before you do, your booking request will fail.</p>
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
          <button onClick={() => navigate(-1)} className="text-slate-500 hover:text-slate-800 font-medium px-4 py-2 transition-colors">
            Cancel
          </button>
          
          <button 
            onClick={() => navigate('/payment', {
              state: {
                roomId: selectedBed.roomId,
                bedNumber: selectedBed.bedNumber,
                amount: totalAmount,
                roomPrice,
                laundryPrice,
                includeLaundry: includeLaundry && laundryConfig.enabled
              }
            })}
            className="bg-dark-900 hover:bg-black text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-dark-900/20 flex items-center gap-2 transition-all"
          >
            <CreditCard size={20} /> Proceed to Pay ({formatINR(totalAmount)})
          </button>
        </div>
      </div>
    </div>
  );
}
