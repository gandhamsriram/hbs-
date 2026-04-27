import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, Sparkles, CreditCard } from 'lucide-react';
import { getRoomPrice } from '../utils/pricing';

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state;

  if (!state || !state.selectedBed) {
    return (
      <div className="mt-20 text-center">
        <p className="text-xl text-slate-600">No booking selected.</p>
        <button onClick={() => navigate('/rooms')} className="text-primary-600 mt-4 underline">Go Back</button>
      </div>
    );
  }

  const { selectedBed, typeDesc, roomNum, type, sharing } = state;
  const price = getRoomPrice(sharing, type);

  return (
    <div className="max-w-3xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Checkout & Amenities</h1>
      
      <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-200">
        <div className="bg-primary-50 p-6 border-b border-primary-100">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-bold text-primary-600 tracking-wider mb-1">RESERVATION SUMMARY</p>
              <h2 className="text-2xl font-bold text-slate-800">Room {roomNum} • Bed {selectedBed.bedNumber}</h2>
              <p className="text-slate-600">{typeDesc}</p>
            </div>
            <div className="bg-white px-4 py-2 rounded-lg font-mono font-bold text-slate-700 shadow-sm border border-slate-100">
              ₹{price.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-start gap-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
            <div className="bg-blue-100 p-3 rounded-full text-blue-600">
              <Sparkles size={24} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Laundry Service Included</h3>
              <p className="text-sm text-slate-600">Your assigned block inherently provides automated laundry service pick-up and drop-off.</p>
            </div>
          </div>

          <div className="flex items-start gap-4 p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
            <div className="bg-amber-100 p-3 rounded-full text-amber-600">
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
            onClick={() => navigate('/payment', { state: { roomId: selectedBed.roomId, bedNumber: selectedBed.bedNumber, amount: price } })}
            className="bg-dark-900 hover:bg-black text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-dark-900/20 flex items-center gap-2 transition-all"
          >
            <CreditCard size={20} /> Proceed to Pay
          </button>
        </div>
      </div>
    </div>
  );
}
