// Telas de login, cadastro, "Minha conta", pedidos e checkout, carregadas sob demanda pelo router.
// Quem só olha a vitrine não baixa os formulários (react-hook-form etc.).
export { LoginPage } from '../auth/LoginPage';
export { RegisterPage } from '../auth/RegisterPage';
export { ForgotPasswordPage } from '../auth/ForgotPasswordPage';
export { ResetPasswordPage } from '../auth/ResetPasswordPage';
export { AccountLayout } from './AccountLayout';
export { AddressesPage } from './AddressesPage';
export { ProfilePage } from './ProfilePage';
export { SecurityPage } from './SecurityPage';
export { MyOrderPage } from '../orders/MyOrderPage';
export { MyOrdersPage } from '../orders/MyOrdersPage';
export { CheckoutPage } from '../checkout/CheckoutPage';
export { OrderConfirmedPage } from '../checkout/OrderConfirmedPage';
