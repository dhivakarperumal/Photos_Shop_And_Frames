import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Home from './Componets/Home/Home.jsx'
import Shop from './Componets/Shop/Shop.jsx'
import ProductDetails from './Componets/Shop/ProductDetails.jsx'
import Cart from './Componets/Cart/Cart.jsx'
import Checkout from './Componets/Checkout/Checkout.jsx'
import About from './Componets/About/About.jsx'
import Contact from './Componets/Contact/Contact.jsx'
import PrivacyPolicy from './Componets/Privacy/PrivacyPolicy.jsx'
import Gifts from './Componets/Gifts/Gifts.jsx'
import GiftDetailsPage from './Componets/Gifts/GiftDetailsPage.jsx'
import Frames from './Componets/Frames/Frames.jsx'
import CustomFrameStudio from './Componets/Frames/CustomFrameStudio.jsx'
import Albums from './Componets/Albums/Albums.jsx'
import AlbumDetailsPage from './Componets/Albums/AlbumDetailsPage.jsx'
import Gallery from './Componets/Gallery/Gallery.jsx'
import Login from './Componets/Auth/Login.jsx'
import Register from './Componets/Auth/Register.jsx'
import Account from './Componets/Auth/Account.jsx'
import PrivateRoute from './PrivateRouter/PrivateRouter.jsx'
import AdminOrders from './Admin/AdminOrders/AdminOrders.jsx'
import NewOrderDetails from './Admin/AdminOrders/NewOrderDetails.jsx'

import AdminDashboard from './Admin/AdminDashboard.jsx'
import AdminProducts from './Admin/AdminProducts/AdminProducts.jsx'
import AddProducts from './Admin/AdminProducts/AddProducts.jsx'
import AddFrame from './Admin/AdminProducts/AddFrame.jsx'
import FramesList from './Admin/AdminProducts/FramesList.jsx'
import AdminReviews from './Admin/AdminReviews/AdminReviews.jsx'
import AdminCategories from './Admin/AdminProducts/Categories.jsx'
import AddCategory from './Admin/AdminProducts/AddCategory.jsx'
import StockDetails from './Admin/AdminProducts/StockDetails.jsx'
import GiftDetails from './Admin/GiftDetails.jsx'
import AdminAlbums from './Admin/AdminAlbums.jsx'
import AddAlbum from './Admin/AddAlbum.jsx'
import AlbumDetails from './Admin/AlbumDetails.jsx'
import BannerManagement from './Admin/Marketting/BannerManagement.jsx'
import VideoManagement from './Admin/Marketting/VideoManagement.jsx'
import GalleryManagement from './Admin/Marketting/GalleryManagement.jsx'
import AddGalleryAlbum from './Admin/Marketting/AddGalleryAlbum.jsx'
import GalleryDetails from './Admin/Marketting/GalleryDetails.jsx'
import Coupons from './Admin/Marketting/Coupons.jsx'
import AdminCustomers from './Admin/AdminCustomers.jsx'
import CustomerDetails from './Admin/CustomerDetails.jsx'
import Billing from './Admin/Billings/Billing.jsx'
import NewBilling from './Admin/Billings/NewBilling.jsx'
import OrderDetails from './Admin/Billings/OrderDetails.jsx'
import AdminLayout from './Admin/Adminpanel.jsx'
import AdminProfile from './Admin/AdminProfile.jsx'
import AdminSettings from './Admin/AdminSettings.jsx'
import AdminDeliverySettings from './Admin/AdminDeliverySettings.jsx'
import AdminReceiptSettings from './Admin/AdminReceiptSettings.jsx'
import GiftBoxManagement from './Admin/GiftBoxManagement.jsx'


import { AuthProvider } from './PrivateRouter/AuthContext.jsx'
import { StoreProvider } from './PrivateRouter/StoreContext.jsx'
import { AdminProvider } from './PrivateRouter/AdminContext';
import RouteError from './Componets/CommonComponents/RouteError.jsx'



const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <RouteError />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      
      {
        path: 'login',
        element: <Login />,
      },
      {
        path: 'register',
        element: <Register />,
      },
      {
        path: 'account',
        element: <PrivateRoute><Account /></PrivateRoute>,
      },
      {
        path: 'shop',
        element: <Shop />,
      },
      {
        path: 'products/:id',
        element: <ProductDetails />,
      },
      {
        path: 'product/:id',
        element: <ProductDetails />,
      },
      {
        path: 'cart',
        element: <Cart />,
      },
      {
        path: 'checkout',
        element: <Checkout />,
      },
      {
        path: 'about',
        element: <About />,
      },
      {
        path: 'contact',
        element: <Contact />,
      },
      {
        path: 'privacy-policy',
        element: <PrivacyPolicy />,
      },
      {
        path: 'gallery',
        element: <Gallery />,
      },
      {
        path: 'gifts',
        element: <Gifts />,
      },
      {
        path: 'gifts/:id',
        element: <GiftDetailsPage />,
      },
      {
        path: 'gift/:id',
        element: <GiftDetailsPage />,
      },
      {
        path: 'frames',
        element: <Frames />,
      },
      {
        path: 'custom-frame',
        element: <CustomFrameStudio />,
      },
      {
        path: 'albums',
        element: <Albums />,
      },
      {
        path: 'albums/:id',
        element: <AlbumDetailsPage />,
      },
      {
        path: 'album/:id',
        element: <AlbumDetailsPage />,
      },

      {
        path: 'admin',
        element: (
          <PrivateRoute allowedRoles={["Super Admin", "Admin"]}>
            <AdminLayout />
          </PrivateRoute>
        ),
        children: [
          {
            index: true,
            element: <AdminDashboard />,
          },
          {
            path: 'products',
            element: <AdminProducts />,
          },
          {
            path: 'gifts',
            element: <GiftBoxManagement />,
          },
          {
            path: 'gifts/:giftId',
            element: <GiftDetails />,
          },
          {
            path: 'products/add',
            element: <AddProducts />,
          },
          {
            path: 'products/edit/:id',
            element: <AddProducts />,
          },
          {
            path: 'frames/add',
            element: <AddFrame />,
          },
          {
            path: 'frames/edit/:id',
            element: <AddFrame />,
          },
          {
            path: 'products/frames',
            element: <FramesList />,
          },
          {
            path: 'frames',
            element: <FramesList />,
          },
          {
            path: 'frames/edit/:id',
            element: <AddFrame />,
          },
          {
            path: 'products/categories',
            element: <AdminCategories />,
          },
          {
            path: 'products/categories/add',
            element: <AddCategory />,
          },
          {
            path: 'products/categories/edit/:categoryId',
            element: <AddCategory />,
          },
          {
            path: 'products/stock-details',
            element: <StockDetails />,
          },
          {
            path: 'albums',
            element: <AdminAlbums />,
          },
          {
            path: 'albums/:albumId',
            element: <AlbumDetails />,
          },
          {
            path: 'albums/add',
            element: <AddAlbum />,
          },
          {
            path: 'banners',
            element: <BannerManagement />,
          },
          {
            path: 'videos',
            element: <VideoManagement />,
          },
          {
            path: 'gallery',
            element: <GalleryManagement />,
          },
          {
            path: 'gallery/:albumId',
            element: <GalleryDetails />,
          },
          {
            path: 'gallery/add',
            element: <AddGalleryAlbum />,
          },
          {
            path: 'coupons',
            element: <Coupons />,
          },
          {
            path: 'customers',
            element: <AdminCustomers />,
          },
          {
            path: 'customers/:userId',
            element: <CustomerDetails />,
          },
          {
            path: 'billing',
            element: <Billing />,
          },
          {
            path: 'billing/new',
            element: <NewBilling />,
          },
          {
            path: 'billing/:orderId',
            element: <OrderDetails />,
          },
          {
            path: 'orders/new/:orderId',
            element: <NewOrderDetails />,
          },
          {
            path: 'reviews',
            element: <AdminReviews />,
          },
          {
            path: 'settings',
            element: <AdminSettings />,
          },
          {
            path: 'settings/profile',
            element: <AdminProfile />,
          },
          {
            path: 'settings/delivery',
            element: <AdminDeliverySettings />,
          },
          {
            path: 'settings/receipt',
            element: <AdminReceiptSettings />,
          },
          {
            path: 'orders',
            element: <AdminOrders />,
          },
          {
            path: 'getorders',
            element: <AdminOrders showNewOrderButton />,
          },
          {
            path: 'orders/new',
            element: <AdminOrders todayOnly />,
          },
          {
            path: 'orders/delivery',
            element: <AdminOrders allowedStatuses={["Delivered", "Completed"]} readOnlyStatus />,
          },
          {
            path: 'orders/cancelled',
            element: <AdminOrders allowedStatuses={["Cancelled"]} readOnlyStatus />,
          },
        ],
      },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <StoreProvider>
        <AdminProvider>
          <RouterProvider router={router} />
        </AdminProvider>
      </StoreProvider>
    </AuthProvider>
  </StrictMode>,
)

// Make token debugger available globally in browser console
if (import.meta.env.DEV) {
  console.log("🔐 Token debugger available. Run checkTokenStatus() in console to debug authentication.");
}
