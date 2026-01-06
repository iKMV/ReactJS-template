import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPenToSquare, faTrash } from '@fortawesome/free-solid-svg-icons';
import { getToken } from '../../../auth/token';
import Swal from 'sweetalert2';

interface User {
  id: number;
  full_name: string;
  email: string;
  user_level_name: string;
  status: 'Active' | 'Inactive' | 'Pending';
  lastLogin?: string;
  viber_number?: string;
  email_address: string;
  prefix?: string;
  
}

interface UserLevel {
  id: number;
  name: string;
}

interface AdUserOption {
  id: string;
  text: string;
}


const UserAccess: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState<boolean>(false);
  const [editSubmitError, setEditSubmitError] = useState<string | null>(null);
  const [userLevels, setUserLevels] = useState<UserLevel[]>([]);
  const [isUserLevelsLoading, setIsUserLevelsLoading] = useState<boolean>(false);
  const [adUsers, setAdUsers] = useState<AdUserOption[]>([]);
  const [isAdUsersLoading, setIsAdUsersLoading] = useState<boolean>(false);
  const initialNewUser = {
    prefix: 'MR',
    full_name: '',
    email_address: '',
    viber_number: '',
    user_level_id: '',
    user_name: '',
  };

  const initialEditUser = {
    id: null as number | null,
    prefix: 'MR',
    full_name: '',
    email_address: '',
    viber_number: '',
    user_level_id: '',
    user_level_name: '',
  };

  const [newUser, setNewUser] = useState(initialNewUser);
  const [editUser, setEditUser] = useState(initialEditUser);
  const itemsPerPage = 10; // You can make this configurable

  // Fetch users from API with search and pagination
  const fetchUsers = async (page: number = 1, search: string = '') => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('Fetching users, page:', page, 'search:', search);
      const response = await axios.get('http://localhost:4000/api/users', {
        params: {
          page,
          limit: itemsPerPage,
          search: search || undefined
        }
      });
      
      console.log('API Response:', response.data);
      
      // Handle the response structure from your backend
      const { data: usersData, pagination } = response.data;
      
      console.log('Processed data:', { 
        usersData, 
        totalItems: pagination.totalItems, 
        totalPages: pagination.totalPages 
      });
      
      setUsers(usersData || []);
      setTotalItems(Number(pagination.totalItems) || 0);
      setTotalPages(Number(pagination.totalPages) || 1);
      setCurrentPage(Number(pagination.page) || 1);
    } catch (err) {
      setError('Failed to fetch users. Please try again later.');
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditUserChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setEditUser((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsEditSubmitting(true);
      setEditSubmitError(null);

      if (!editUser.id) {
        setEditSubmitError('Missing user id');
        return;
      }

      const token = getToken();
      await axios.put(
        `http://localhost:4000/api/users/${editUser.id}`,
        {
          email_address: editUser.email_address,
          viber_number: editUser.viber_number ? `09${editUser.viber_number}` : null,
          user_level_id: editUser.user_level_id ? Number(editUser.user_level_id) : null
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );

      closeEditModal();
      fetchUsers(currentPage, searchQuery);

      setTimeout(() => {
        void Swal.fire({
          icon: 'success',
          title: 'Success',
          text: 'User updated successfully',
          timer: 1500,
          showConfirmButton: false,
        });
      }, 50);
    } catch (err: any) {
      const apiMessage = err?.response?.data?.message || err?.response?.data?.error;
      const details = err?.response?.data?.details;
      setEditSubmitError(String(apiMessage || details || err?.message || 'Failed to update user'));
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // Initial data fetch
  useEffect(() => {
    fetchUsers(currentPage, searchQuery);
  }, [currentPage, searchQuery]);

  useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditModalOpen) {
          setIsEditModalOpen(false);
        } else {
          setIsAddModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAddModalOpen, isEditModalOpen]);

  useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isAddModalOpen, isEditModalOpen]);

  useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return;

    const fetchUserLevels = async () => {
      try {
        setIsUserLevelsLoading(true);
        const token = getToken();
        const res = await axios.get('http://localhost:4000/api/users/levels', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        const levels = Array.isArray(res?.data?.data) ? res.data.data : [];
        setUserLevels(levels);
      } catch (err) {
        console.error('Error fetching user levels:', err);
        setUserLevels([]);
      } finally {
        setIsUserLevelsLoading(false);
      }
    };

    fetchUserLevels();
  }, [isAddModalOpen, isEditModalOpen]);

  useEffect(() => {
    if (!isEditModalOpen) return;
    if (editUser.user_level_id) return;
    if (!editUser.user_level_name) return;
    if (!Array.isArray(userLevels) || userLevels.length === 0) return;

    const roleName = String(editUser.user_level_name).trim().toLowerCase();
    const matchedLevel = userLevels.find(
      (lvl) => String(lvl.name || '').trim().toLowerCase() === roleName,
    );
    if (!matchedLevel) return;

    setEditUser((prev) => {
      if (prev.user_level_id) return prev;
      return { ...prev, user_level_id: String(matchedLevel.id) };
    });
  }, [isEditModalOpen, userLevels, editUser.user_level_id, editUser.user_level_name]);

  useEffect(() => {
    if (!isAddModalOpen) return;

    const fetchAdUsers = async () => {
      try {
        setIsAdUsersLoading(true);
        const token = getToken();
        const res = await axios.get('http://localhost:4000/api/users/ad-users', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        const items = Array.isArray(res?.data?.data) ? res.data.data : [];
        setAdUsers(items);
      } catch (err) {
        console.error('Error fetching AD users:', err);
        setAdUsers([]);
      } finally {
        setIsAdUsersLoading(false);
      }
    };

    fetchAdUsers();
  }, [isAddModalOpen]);

  // Handle search input change with debounce
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);

    // Clear previous timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Set a new timeout to avoid making too many API calls
    const timeout = setTimeout(() => {
      setCurrentPage(1); // Reset to first page when searching
      fetchUsers(1, value);
    }, 500); // 500ms delay

    setSearchTimeout(timeout);
  };

  // Handle page change
  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
    fetchUsers(newPage, searchQuery);
  };

  const resetAddUserForm = () => {
    setNewUser(initialNewUser);
    setSubmitError(null);
    setIsSubmitting(false);
  };

  const resetEditUserForm = () => {
    setEditUser(initialEditUser);
    setEditSubmitError(null);
    setIsEditSubmitting(false);
  };

  const closeAddModal = () => {
    setIsAddModalOpen(false);
    resetAddUserForm();
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    resetEditUserForm();
  };

  const openEditModal = (user: User) => {
    const emailAddress = user.email_address || user.email || '';

    const rawViber = String(user.viber_number || '');
    const digits = rawViber.replace(/\D/g, '');
    const local = digits.startsWith('09') ? digits.slice(2) : digits;

    const roleNameRaw = String(user.user_level_name || '').trim();
    const roleName = roleNameRaw.toLowerCase();
    const matchedLevel = userLevels.find(
      (lvl) => String(lvl.name || '').trim().toLowerCase() === roleName,
    );

    setEditUser({
      id: user.id,
      prefix: user.prefix ? String(user.prefix).trim() : 'MR',
      full_name: user.full_name || '',
      email_address: emailAddress,
      viber_number: local.slice(0, 9),
      user_level_id: matchedLevel ? String(matchedLevel.id) : '',
      user_level_name: roleNameRaw,
    });
    setIsEditModalOpen(true);
  };

  const handleNewUserChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setNewUser((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const token = getToken();
      await axios.post(
        'http://localhost:4000/api/users',
        {
          full_name: newUser.full_name,
          user_name: newUser.user_name,
          email_address: newUser.email_address,
          viber_number: newUser.viber_number ? `09${newUser.viber_number}` : null,
          user_level_id: newUser.user_level_id ? Number(newUser.user_level_id) : null,
          prefix: newUser.prefix,
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );

      closeAddModal();
      fetchUsers(currentPage, searchQuery);

      setTimeout(() => {
        void Swal.fire({
          icon: 'success',
          title: 'Success',
          text: 'User created successfully',
          timer: 1500,
          showConfirmButton: false,
        });
      }, 50);
    } catch (err: any) {
      const apiMessage = err?.response?.data?.message || err?.response?.data?.error;
      const details = err?.response?.data?.details;
      setSubmitError(String(apiMessage || details || 'Failed to create user'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status badge component
  const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const statusStyles = {
      Active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      Inactive: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
      Pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    };

    return (
      <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyles[status as keyof typeof statusStyles] || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'}`}>
        {status}
      </span>
    );
  };

  // Loading state
  if (loading && users.length === 0) {
    return (
      <div className="p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">User Access</h2>
          <div className="text-sm text-gray-500">
            <span>Home</span>
            <span className="mx-2">/</span>
            <span className="text-gray-700">User Access</span>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-2 text-gray-600 dark:text-gray-300">Loading users...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">User Access</h2>
          <div className="text-sm text-gray-500">
            <span>Home</span>
            <span className="mx-2">/</span>
            <span className="text-gray-700">User Access</span>
          </div>
        </div>
        <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-400 dark:border-red-500 p-4 rounded">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-200">
                {error}
              </p>
              <button
                onClick={() => fetchUsers(currentPage)}
                className="mt-2 px-4 py-2 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-200 rounded-md text-sm font-medium hover:bg-red-200 dark:hover:bg-red-900 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-900 focus:ring-red-500"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="p-1">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">User Access</h2>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
        {/* Search and filter bar */}
        <div className="px-4 py-4 sm:px-6 flex justify-between items-center border-b border-gray-200 dark:border-gray-700">
          <div className="flex-1 max-w-lg">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400 dark:text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md leading-5 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-200 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="Search by name, role, or department..."
                value={searchQuery}
                onChange={handleSearchChange}
              />
            </div>
          </div>
          <div className="ml-4">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-900 focus:ring-indigo-500"
            >
              <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Add User
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg">
          <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th scope="col" className="w-32 px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Actions
                </th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Name
                </th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Viber Number
                </th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Role
                </th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Status
                </th>
                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-gray-100">
                  Email Address
                </th>
               
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-10 text-sm text-gray-500 dark:text-gray-400 text-center"
                  >
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((user: User) => (
                  <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-300">
                      <div className="flex space-x-2">
                        <button 
                          className="rounded bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 edit-user"
                          title="Edit user"
                          onClick={() => openEditModal(user)}
                        >
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                        <button 
                          className="rounded bg-red-50 dark:bg-red-900/30 px-2 py-1 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900 delete-user"
                          title="Delete user"
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-4 pl-3 pr-4 sm:pr-6">
                      <div className="flex items-center">
                        <div className="h-10 w-10 flex-shrink-0">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40">
                            <span className="text-sm font-medium leading-none text-indigo-700 dark:text-indigo-200">
                              {user.full_name.split(' ').map(n => n[0]).join('')}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="font-medium text-gray-900 dark:text-gray-100">{user.full_name}</div>
                          <div className="text-gray-500 dark:text-gray-400">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-300">
                      {user.viber_number || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <span className="inline-flex items-center rounded-full bg-blue-100 dark:bg-blue-900/30 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:text-blue-300">
                        {user.user_level_name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <StatusBadge status={user.status} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-300">
                      {user.email_address || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="bg-white dark:bg-gray-800 px-4 py-3 flex items-center justify-between border-t border-gray-200 dark:border-gray-700 sm:px-6">
  <div className="flex-1 flex justify-between sm:hidden">
    <button
      onClick={() => handlePageChange(Number(currentPage) - 1)}
      disabled={Number(currentPage) === 1}
      className={`relative inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 text-sm font-medium rounded-md ${
        Number(currentPage) === 1 ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed' : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
      }`}
    >
      Previous
    </button>
    <button
      onClick={() => handlePageChange(Number(currentPage) + 1)}
      disabled={Number(currentPage) === Number(totalPages)}
      className={`ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 text-sm font-medium rounded-md ${
        Number(currentPage) === Number(totalPages) ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed' : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
      }`}
    >
      Next
    </button>
  </div>
  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
    <div>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        Showing <span className="font-medium">{(Number(currentPage) - 1) * Number(itemsPerPage) + 1}</span> to{' '}
        <span className="font-medium">
          {Math.min(Number(currentPage) * Number(itemsPerPage), Number(totalItems))}
        </span>{' '}
        of <span className="font-medium">{Number(totalItems)}</span> results
      </p>
    </div>
    <div>
      <nav className="nav relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
        <button
          onClick={() => handlePageChange(Number(currentPage) - 1)}
          disabled={Number(currentPage) === 1}
          className={`relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-medium ${
            Number(currentPage) === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
          }`}
        >
          <span className="sr-only">Previous</span>
          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </button>
        {Array.from({ length: Math.min(5, Number(totalPages)) }, (_, i) => {
          // Show first page, last page, current page, and pages around current page
          let pageNum;
          const currentPageNum = Number(currentPage);
          const totalPagesNum = Number(totalPages);
          
          if (totalPagesNum <= 5) {
            pageNum = i + 1;
          } else if (currentPageNum <= 3) {
            pageNum = i + 1;
          } else if (currentPageNum >= totalPagesNum - 2) {
            pageNum = totalPagesNum - 4 + i;
          } else {
            pageNum = currentPageNum - 2 + i;
          }
          
          if ((i === 1 && currentPageNum > 3) || (i === 3 && currentPageNum < totalPagesNum - 2)) {
            return (
              <span key={`ellipsis-${i}`} className="relative inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-medium text-gray-700 dark:text-gray-300">
                ...
              </span>
            );
          }
          
          return (
            <button
              key={pageNum}
              onClick={() => handlePageChange(pageNum)}
              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                Number(currentPage) === pageNum
                  ? 'z-10 bg-indigo-50 dark:bg-indigo-900/40 border-indigo-500 dark:border-indigo-600 text-indigo-600 dark:text-indigo-300'
                  : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          onClick={() => handlePageChange(Number(currentPage) + 1)}
          disabled={Number(currentPage) === Number(totalPages)}
          className={`relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-medium ${
            Number(currentPage) === Number(totalPages) ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
          }`}
        >
          <span className="sr-only">Next</span>
          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
        </button>
      </nav>
    </div>
  </div>
</div>
      </div>
    </div>

            {/* MODAL ADD USER */}
    {isAddModalOpen ? createPortal(
      <div className="fixed inset-0 flex items-center justify-center p-4 add-modal" style={{ zIndex: 2147483647 }}>
        <div
          className="fixed inset-0 bg-black/50 z-0 modal-insert"
          onClick={closeAddModal}
        />
        <div className="relative z-10 w-full max-w-lg rounded-lg bg-white dark:bg-gray-800 shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Add User</h2>
            <button
              type="button"
              onClick={closeAddModal}
              className="rounded-md p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200"
              aria-label="Close"
            >
              <span className="text-xl leading-none">×</span>
            </button>
          </div>

          <form onSubmit={handleAddUserSubmit} className="px-6 py-4">
            {submitError ? (
              <div className="mb-4 rounded-md border border-red-200 dark:border-red-500 bg-red-50 dark:bg-red-900/30 px-3 py-2 text-sm text-red-700 dark:text-red-200">
                {submitError}
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Title:</label>
                <select
                  name="prefix"
                  value={newUser.prefix}
                  onChange={handleNewUserChange}
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                >
                  <option value="MR">MR</option>
                  <option value="MS">MS</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">User Name:</label>
                  <select
                      name="user_name"
                      value={newUser.user_name}
                      onChange={(e) => {
                        const selected = e.target.value;
                        const matched = selected ? adUsers.find((u) => u.id === selected) : undefined;
                        setNewUser((prev) => ({
                          ...prev,
                          user_name: selected,
                          full_name: selected ? (matched?.text ?? prev.full_name) : '',
                        }));
                      }}
                      className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                      disabled={isAdUsersLoading}
                      required
                    >
                      <option value="">{isAdUsersLoading ? 'Loading usernames...' : 'Select username'}</option>
                      {adUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.id}
                        </option>
                      ))}
                    </select>
              </div>

               <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Full Name:</label>
                  <input
                    name="full_name"
                    value ={newUser.full_name}
                    disabled
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-700 px-3 py-2 text-sm text-gray-700 dark:text-gray-300"
                    type="text"
                    placeholder='Full Name'
                    required
                  />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email Address:</label>
                <input
                  name="email_address"
                  value={newUser.email_address}
                  onChange={handleNewUserChange}
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                  type="email"
                  placeholder='Email Address'
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Viber Number:</label>
                <div className="mt-1 flex rounded-md shadow-sm">
                  <span className="inline-flex items-center rounded-l-md border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 px-3 text-sm text-gray-500 dark:text-gray-300">
                    09
                  </span>
                  <input
                    name="viber_number"
                    value={newUser.viber_number}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 9);
                      setNewUser((prev) => ({ ...prev, viber_number: digitsOnly }));
                    }}
                    className="block w-full flex-1 rounded-none rounded-r-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder='XXXXXXXXX'
                    maxLength={9}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Role:</label>
                <select
                  name="user_level_id"
                  value={newUser.user_level_id}
                  onChange={handleNewUserChange}
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                  disabled={isUserLevelsLoading}
                >
                  <option value="">{isUserLevelsLoading ? 'Loading roles...' : 'Select role'}</option>
                  {userLevels.map((lvl) => (
                    <option key={lvl.id} value={String(lvl.id)}>
                      {lvl.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeAddModal}
                className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                disabled={isSubmitting}
              >
                Save
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body
    ) : null}

    {/* MODAL EDIT USER */}
    {isEditModalOpen ? createPortal(
      <div className="fixed inset-0 flex items-center justify-center p-4 edit-modal" style={{ zIndex: 2147483647 }}>
        <div
          className="fixed inset-0 bg-black/50 z-0"
          onClick={closeEditModal}
        />
        <div className="relative z-10 w-full max-w-lg rounded-lg bg-white dark:bg-gray-800 shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Edit User</h2>
            <button
              type="button"
              onClick={closeEditModal}
              className="rounded-md p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200"
              aria-label="Close"
            >
              <span className="text-xl leading-none">×</span>
            </button>
          </div>

          <form onSubmit={handleEditUserSubmit} className="px-6 py-4">
            {editSubmitError ? (
              <div className="mb-4 rounded-md border border-red-200 dark:border-red-500 bg-red-50 dark:bg-red-900/30 px-3 py-2 text-sm text-red-700 dark:text-red-200">
                {editSubmitError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Full Name</label>
                <input
                  name="full_name"
                  value={editUser.full_name}
                  disabled
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-700 px-3 py-2 text-sm text-gray-700 dark:text-gray-300"
                  type="text"
                  placeholder="Full Name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email Address</label>
                <input
                  name="email_address"
                  value={editUser.email_address}
                  onChange={handleEditUserChange}
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                  type="email"
                  placeholder="Email Address"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Viber Number</label>
                <div className="mt-1 flex rounded-md shadow-sm">
                  <span className="inline-flex items-center rounded-l-md border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 px-3 text-sm text-gray-500 dark:text-gray-300">
                    09
                  </span>
                  <input
                    name="viber_number"
                    value={editUser.viber_number}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 9);
                      setEditUser((prev) => ({ ...prev, viber_number: digitsOnly }));
                    }}
                    className="block w-full flex-1 rounded-none rounded-r-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="XXXXXXXXX"
                    maxLength={9}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Role</label>
                <select
                  name="user_level_id"
                  value={editUser.user_level_id}
                  onChange={handleEditUserChange}
                  className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-gray-200"
                  disabled={isUserLevelsLoading}
                >
                  <option value="">{isUserLevelsLoading ? 'Loading roles...' : 'Select role'}</option>
                  {userLevels.map((lvl) => (
                    <option key={lvl.id} value={String(lvl.id)}>
                      {lvl.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeEditModal}
                className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                disabled={isEditSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                disabled={isEditSubmitting}
              >
                Save
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body
    ) : null}
    </>
  );
};

export default UserAccess;
