// src/app/(dashboard)/users/UsersClient.tsx
'use client'

import { useState } from 'react'
import { UserRole, StoreLocation } from '@/types/database'
import { Trash2, UserPlus, Shield, MapPin } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { updateUserRole, deleteUser, createUser } from './actions'

interface AppUser {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  role: UserRole;
  store_id: string | null;
  store_name: string;
}

interface UsersClientProps {
  initialUsers: AppUser[];
  stores: StoreLocation[];
}

export default function UsersClient({ initialUsers, stores }: UsersClientProps) {
  const [users, setUsers] = useState<AppUser[]>(initialUsers)
  
  // Create User Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete Modal States
  const [userToDelete, setUserToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  async function handleAddUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')
    
    const formData = new FormData(e.currentTarget)
    const result = await createUser(formData)
    
    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      setIsAddModalOpen(false)
      setIsSubmitting(false)
      window.location.reload()
    }
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    setLoadingId(userId)
    const result = await updateUserRole(userId, newRole)
    if (result.error) alert(`Failed to update role: ${result.error}`)
    else setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u))
    setLoadingId(null)
  }

  async function confirmDeleteUser() {
    if (!userToDelete) return
    setIsDeleting(true)
    const result = await deleteUser(userToDelete)
    if (result.error) alert(`Failed to delete user: ${result.error}`)
    else setUsers(users.filter(u => u.id !== userToDelete))
    
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setUserToDelete(null)
  }

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete User Account"
        message="Are you sure you want to permanently delete this user? They will lose access immediately."
        confirmText="Yes, Delete User"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDeleteUser}
        onCancel={() => { setIsDeleteModalOpen(false); setUserToDelete(null); }}
      />

      <div className="flex justify-end bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <button 
          onClick={() => setIsAddModalOpen(true)} 
          className="bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center"
        >
          <UserPlus className="h-5 w-5 mr-2" /> Add New User
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">Staff Member</th>
                <th className="px-6 py-4 font-semibold">Assigned Branch</th>
                <th className="px-6 py-4 font-semibold">Joined Date</th>
                <th className="px-6 py-4 font-semibold">System Role</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="w-9 h-9 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold mr-3">
                          {u.full_name ? u.full_name.charAt(0).toUpperCase() : u.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900">{u.full_name}</p>
                          <p className="text-xs text-gray-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {u.store_name !== 'Unassigned' ? (
                        <span className="inline-flex items-center text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md text-xs font-semibold">
                          <MapPin className="w-3 h-3 mr-1 text-gray-500" /> {u.store_name}
                        </span>
                      ) : (
                        <span className="text-gray-400 italic text-xs">Unassigned</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={u.role}
                        disabled={loadingId === u.id}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className={`font-semibold text-xs px-3 py-1.5 rounded-lg border outline-none cursor-pointer transition-colors ${
                          u.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' 
                          : u.role === 'MANAGER' ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-gray-100 text-gray-700 border-gray-200'
                        }`}
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="SELLS">SELLS</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => { setUserToDelete(u.id); setIsDeleteModalOpen(true); }} 
                        className="text-gray-400 hover:text-red-600 transition-colors p-2 rounded-lg hover:bg-red-50" 
                        title="Delete User"
                      >
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center">
                <Shield className="w-5 h-5 mr-2 text-brand" /> Create Staff Account
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleAddUser} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input required name="full_name" type="text" placeholder="e.g. Dawit Tadesse" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
                <input required name="email" type="email" placeholder="staff@example.com" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password *</label>
                <input required name="password" type="password" placeholder="At least 6 characters" minLength={6} className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Branch (Optional)</label>
                <select name="store_id" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand bg-white">
                  <option value="">-- No Branch (Central / Remote) --</option>
                  {stores.map(store => (
                    <option key={store.id} value={store.id}>{store.name} ({store.location})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">System Role *</label>
                <select name="role" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand bg-white">
                  <option value="SELLS">Sales (SELLS)</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg font-medium">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-brand text-white rounded-lg font-medium shadow-sm hover:bg-brand-hover">
                  {isSubmitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}