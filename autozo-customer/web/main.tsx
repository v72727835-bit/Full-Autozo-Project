import { AppRegistry } from 'react-native';
import App from '../App';
import './index.css';

AppRegistry.registerComponent('AnshpathCustomer', () => App);
AppRegistry.runApplication('AnshpathCustomer', {
  initialProps: {},
  // On the phone this is a number, here it is the element itself.
  rootTag: document.getElementById('root') as never,
});
